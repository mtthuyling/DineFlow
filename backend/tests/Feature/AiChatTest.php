<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AiChatTest extends TestCase
{
    public function test_it_filters_out_hallucinated_and_unavailable_menu_items(): void
    {
        config()->set('services.gemini.api_key', 'test-key');
        config()->set('services.gemini.model', 'gemini-3.5-flash-lite');

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => json_encode([
                                'reply' => 'Mình gợi ý Phở Bò Wagyu cho bạn nhé!',
                                'recommendedItems' => [
                                    ['id' => 'dish-valid', 'reason' => '🔥 Best-seller'],
                                    ['id' => 'dish-out-of-stock', 'reason' => 'Tạm hết'],
                                    ['id' => 'dish-fake-hallucinated', 'reason' => 'Bịa ra'],
                                ],
                                'actions' => [
                                    ['type' => 'open_cart', 'label' => 'Xem giỏ hàng'],
                                    ['type' => 'invalid_action', 'label' => 'Không hợp lệ'],
                                ],
                                'cartAction' => [
                                    'type' => 'add_to_cart',
                                    'menuItemId' => 'dish-out-of-stock',
                                    'quantity' => 2,
                                    'note' => 'không hành',
                                ],
                            ], JSON_UNESCAPED_UNICODE),
                        ]],
                    ],
                ]],
            ], 200),
        ]);

        $response = $this->postJson('/api/v1/ai/chat', [
            'message' => 'Gợi ý món ngon hôm nay',
            'table_name' => 'Bàn 01',
            'menu_items' => [
                [
                    'id' => 'dish-valid',
                    'name' => 'Phở Bò Wagyu',
                    'price' => 125000,
                    'isAvailable' => true,
                    'isBestSeller' => true,
                ],
                [
                    'id' => 'dish-out-of-stock',
                    'name' => 'Bún Bò Huế',
                    'price' => 75000,
                    'isAvailable' => false,
                ],
            ],
        ]);

        $response->assertOk()
            ->assertJsonPath('data.reply', 'Mình gợi ý Phở Bò Wagyu cho bạn nhé!')
            ->assertJsonCount(1, 'data.recommended_items')
            ->assertJsonPath('data.recommended_items.0.id', 'dish-valid')
            ->assertJsonCount(1, 'data.actions')
            ->assertJsonPath('data.actions.0.type', 'open_cart')
            ->assertJsonPath('data.cart_action.type', 'none');
    }

    public function test_it_allows_valid_add_to_cart_action_for_available_dish(): void
    {
        config()->set('services.gemini.api_key', 'test-key');
        config()->set('services.gemini.model', 'gemini-3.5-flash-lite');

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => json_encode([
                                'reply' => 'Đã thêm 2 phần Phở Bò Wagyu không hành vào giỏ hàng!',
                                'recommendedItems' => [
                                    ['id' => 'dish-valid', 'reason' => '🛒 Đã thêm vào giỏ'],
                                ],
                                'actions' => [
                                    ['type' => 'open_cart', 'label' => '🛒 Xem Giỏ hàng'],
                                ],
                                'cartAction' => [
                                    'type' => 'add_to_cart',
                                    'menuItemId' => 'dish-valid',
                                    'quantity' => 2,
                                    'note' => 'không hành',
                                ],
                            ], JSON_UNESCAPED_UNICODE),
                        ]],
                    ],
                ]],
            ], 200),
        ]);

        $response = $this->postJson('/api/v1/ai/chat', [
            'message' => 'Cho mình đặt 2 phần Phở Bò Wagyu không hành',
            'menu_items' => [
                [
                    'id' => 'dish-valid',
                    'name' => 'Phở Bò Wagyu',
                    'price' => 125000,
                    'isAvailable' => true,
                ],
            ],
        ]);

        $response->assertOk()
            ->assertJsonPath('data.cart_action.type', 'add_to_cart')
            ->assertJsonPath('data.cart_action.menuItemId', 'dish-valid')
            ->assertJsonPath('data.cart_action.quantity', 2)
            ->assertJsonPath('data.cart_action.note', 'không hành');
    }
}
