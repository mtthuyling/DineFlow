import React, { useState, useMemo, useRef, useEffect } from 'react';
import { MenuItem, OrderItem } from '../../types';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatVND, formatSTT } from '../../utils/dinhDang';
import {
  Send,
  Plus,
  X,
  Flame,
  Heart,
  Wallet,
  Leaf,
  Coffee,
  Utensils,
  RotateCcw,
  KeyRound,
  HelpCircle,
  Bell,
  ShoppingBag,
} from 'lucide-react';

interface TroLyAmThucAIProps {
  menuItems: MenuItem[];
  cartItems: OrderItem[];
  tableName: string;
  customerName?: string;
  onSelectItem: (item: MenuItem) => void;
  onQuickAddToCart?: (item: MenuItem, quantity: number, note?: string) => void;
  onOpenCart?: () => void;
  onCallStaff?: () => void;
}

interface RecommendedDish {
  item: MenuItem;
  reason: string;
}

interface ChatAction {
  type: 'open_cart' | 'call_staff';
  label: string;
}

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  recommendations?: RecommendedDish[];
  actions?: ChatAction[];
  timestamp: number;
}

/**
 * Icon Trợ lý ảo chuẩn theo tệp đính kèm (Đĩa tròn, Nĩa 3 răng bên trái, Dao bên phải)
 */
export const AiPlateIcon: React.FC<{ size?: number; inverted?: boolean }> = ({
  size = 24,
  inverted = false,
}) => (
  <img
    src="/ai-assistant-icon.png"
    alt="Trợ lý AI DineFlow"
    style={{
      width: `${size}px`,
      height: `${size}px`,
      objectFit: 'contain',
      filter: inverted ? 'brightness(0) invert(1)' : 'none',
      flexShrink: 0,
      display: 'block',
    }}
  />
);

type QuickMoodKey = 'bestseller' | 'warm' | 'healthy' | 'couple' | 'budget' | 'drink_dessert';

const QUICK_MOODS: {
  key: QuickMoodKey;
  label: string;
  prompt: string;
  icon: React.ReactNode;
}[] = [
  {
    key: 'bestseller',
    label: 'Món Best-Seller phải thử',
    prompt: 'Món nào bán chạy nhất (best-seller) ở quán vậy?',
    icon: <Flame size={14} />,
  },
  {
    key: 'warm',
    label: 'Ấm bụng & Đậm đà',
    prompt: 'Mình đang đói, muốn ăn món chính nào nóng hổi, đậm đà, no lâu.',
    icon: <Utensils size={14} />,
  },
  {
    key: 'healthy',
    label: 'Chay / Thanh đạm / Không cay',
    prompt: 'Quán có món chay, ít cay hoặc không chứa hải sản/đậu phộng không?',
    icon: <Leaf size={14} />,
  },
  {
    key: 'couple',
    label: 'Combo 2 - 4 người tiết kiệm',
    prompt: 'Mình đi 2 người / nhóm 4 người thì nên gọi combo nào cho tiết kiệm?',
    icon: <Heart size={14} />,
  },
  {
    key: 'budget',
    label: 'Ngon & Tiết kiệm (< 75k)',
    prompt: 'Gợi ý giúp mình các món ăn và thức uống ngon có giá dưới 75.000đ.',
    icon: <Wallet size={14} />,
  },
  {
    key: 'drink_dessert',
    label: 'Đồ ngọt & Giải nhiệt',
    prompt: 'Hôm nay mình mệt nên muốn tìm cái gì đó ngọt một chút và mát lạnh.',
    icon: <Coffee size={14} />,
  },
];

// 5 Nhóm câu hỏi mẫu chuẩn theo 20 kịch bản thực tế của khách hàng
const FAQ_CATEGORIES: {
  id: string;
  label: string;
  questions: string[];
}[] = [
  {
    id: 'menu',
    label: '1. Thực đơn & Gợi ý',
    questions: [
      'Quán hôm nay có những món gì / gửi mình xem menu với?',
      'Món nào bán chạy nhất (best-seller) ở quán vậy?',
      'Mình đi 2 người / nhóm 4 người thì nên gọi combo nào cho tiết kiệm?',
      'Quán có món chay, ít cay hoặc không chứa hải sản/đậu phộng không?',
      'Món Phở Bò Wagyu còn hàng không, hay hết rồi?',
    ],
  },
  {
    id: 'order',
    label: '2. Đặt món & Ghi chú',
    questions: [
      'Cho mình đặt 2 phần Cơm Gà Xối Mỡ Da Giòn nhé.',
      'Mình muốn ghi chú không hành, ít đá / 50% đường, thêm trân châu được không?',
      'Mình muốn đổi món hoặc thêm/bớt số lượng trong đơn vừa chọn thì làm sao?',
      'Có thể đặt hẹn giờ giao vào lúc 12h trưa nay không?',
    ],
  },
  {
    id: 'promo',
    label: '3. Giá & Khuyến mãi',
    questions: [
      'Hôm nay quán có mã giảm giá hay chương trình freeship nào không?',
      'Tổng tiền đơn của mình sau khi áp mã là bao nhiêu?',
      'Đơn tối thiểu bao nhiêu tiền thì được giao hàng / miễn phí ship?',
    ],
  },
  {
    id: 'delivery',
    label: '4. Giao hàng & Theo dõi',
    questions: [
      'Giao về địa chỉ Quận 3 thì phí ship bao nhiêu và mất khoảng bao lâu?',
      'Đơn hàng của mình đang làm hay shipper lấy hàng rồi?',
      'Mình nhập nhầm địa chỉ / số điện thoại nhận hàng, đổi lại giúp mình được không?',
    ],
  },
  {
    id: 'support',
    label: '5. Thanh toán & Hỗ trợ',
    questions: [
      'Quán hỗ trợ những hình thức thanh toán nào? Có COD hoặc chuyển khoản không?',
      'Mình muốn hủy đơn vừa đặt có được không?',
      'Đơn giao tới bị thiếu món / sai món / đổ nước, quán xử lý giúp mình với!',
      'Mình muốn xuất hóa đơn VAT cho công ty thì làm thế nào?',
      'Quán mở cửa đến mấy giờ? Có thể gặp nhân viên tư vấn trực tiếp không?',
    ],
  },
];

/**
 * Hiển thị văn bản trả lời của AI mượt mà (chuyển **in đậm**, *in nghiêng* và `code` thành thẻ HTML)
 */
function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && !part.startsWith('**') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          style={{
            background: '#FFEAD3',
            color: '#D46743',
            padding: '1px 6px',
            borderRadius: '4px',
            fontWeight: 700,
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function normalizeVietnamese(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

/**
 * Tìm món ăn trong thực đơn được khách nhắc tên trực tiếp trong câu hỏi
 */
function findDishByNameInQuery(query: string, allItems: MenuItem[]): MenuItem | undefined {
  const qLower = query.toLowerCase();
  const qNorm = normalizeVietnamese(query);

  // Khớp chính xác tên đầy đủ trước
  const exact = allItems.find(
    m => qLower.includes(m.name.toLowerCase()) || qNorm.includes(normalizeVietnamese(m.name))
  );
  if (exact) return exact;

  // Khớp theo cụm từ khóa đặc trưng của từng món
  for (const item of allItems) {
    const words = item.name
      .toLowerCase()
      .split(/\s+/)
      .filter(w => w.length >= 2);
    if (words.length >= 2) {
      const firstTwo = `${words[0]} ${words[1]}`;
      if (qLower.includes(firstTwo) || qNorm.includes(normalizeVietnamese(firstTwo))) {
        return item;
      }
    }
  }
  return undefined;
}

/**
 * Nhận diện toàn diện khẩu vị, vị giác (ngọt, chua, cay, mặn, béo, thanh, giòn, nóng, mát...),
 * cảm xúc/thể trạng (mệt, đói, khát, buồn ngủ, stress, tụt đường...) và yêu cầu tìm món ăn
 */
function detectTasteAndCravingIntent(query: string) {
  const q = query.toLowerCase().trim();

  const isSweet =
    /ngọt|đường|tụt đường|tụt huyết áp|bánh|tiramisu|kem|socola|chocolate|tráng miệng|kẹo|dịu ngọt|ngọt ngào/.test(q);
  const isSourOrFresh =
    /chua|chua ngọt|thanh mát|tươi mát|mát lạnh|giải nhiệt|giải ngấy|đá|lạnh|cam|đào|sả|chanh|dâu|trái cây|nóng nực|oi bức|khát/.test(q);
  const isSpicy =
    /cay|cay nồng|tê cay|ớt|tiêu|đậm vị|kích thích vị giác/.test(q) && !/không cay|ít cay/.test(q);
  const isRichCreamy =
    /béo|ngậy|bơ|phô mai|cheese|mềm|tan trong miệng|wagyu|thượng hạng/.test(q) && !/ít béo|không đậu phộng|dị ứng đậu phộng/.test(q);
  const isCrispy =
    /giòn|giòn rụm|da giòn|chiên|xối mỡ|rụm/.test(q);
  const isSavoryWarm =
    /mặn|đậm đà|nóng hổi|nóng|ấm bụng|ấm|nước dùng|súp|cháo|phở|bún|cơm|mì|bò|gà|đói|no lâu|chắc bụng|mưa|trời lạnh/.test(q);
  const isBitterAwake =
    /đắng|cà phê|coffee|cafe|buồn ngủ|tỉnh táo|tỉnh ngủ|mất tập trung/.test(q);
  const isHealthyLight =
    /chay|thanh đạm|healthy|nhẹ bụng|ít dầu mỡ|ít béo|giảm cân|eat clean|salad|rau|gỏi cuốn|cá hồi|calo|kcal|dinh dưỡng|ít cay|không chứa hải sản|đậu phộng|dị ứng/.test(q);
  const isTiredOrStressed =
    /mệt|đuối|kiệt sức|căng thẳng|stress|áp lực|buồn|chán|tâm trạng|uể oải|không có sức|ốm|cảm|đau họng/.test(q);
  const isCoupleOrGroup =
    /2 người|hai người|4 người|bốn người|3 người|nhóm|gia đình|bạn bè|hẹn hò|cặp đôi|combo|chia sẻ/.test(q);
  const isGeneralFoodAsk =
    /gợi ý|tư vấn|ăn gì|uống gì|món gì|món nào|có những món gì|xem menu|gửi mình xem menu|có gì ngon|best-seller|best seller|bán chạy|thực đơn|menu|khai vị|món chính|đồ uống|thèm|muốn tìm|kiếm cái gì|món mới|rẻ|tiết kiệm|đắt|sang trọng|vip/.test(q) ||
    /\d+\s*k\b/.test(q);

  const hasAnyTasteOrFoodIntent =
    isSweet ||
    isSourOrFresh ||
    isSpicy ||
    isRichCreamy ||
    isCrispy ||
    isSavoryWarm ||
    isBitterAwake ||
    isHealthyLight ||
    isTiredOrStressed ||
    isCoupleOrGroup ||
    isGeneralFoodAsk;

  return {
    isSweet,
    isSourOrFresh,
    isSpicy,
    isRichCreamy,
    isCrispy,
    isSavoryWarm,
    isBitterAwake,
    isHealthyLight,
    isTiredOrStressed,
    isCoupleOrGroup,
    isGeneralFoodAsk,
    hasAnyTasteOrFoodIntent,
  };
}

function isAskingForDishRecommendations(query: string): boolean {
  const q = query.toLowerCase().trim();
  // Nếu khách đang hỏi chính sách giao hàng, thanh toán, đổi địa chỉ, hủy đơn, thiếu món, VAT, giờ mở cửa -> trả lời chính sách, không ép hiện thẻ món
  if (
    /phí ship|mất khoảng bao lâu|đang làm hay shipper|nhập nhầm địa chỉ|số điện thoại nhận hàng|hình thức thanh toán|thanh toán khi nhận hàng|cod|ví điện tử|muốn hủy đơn|thiếu món|sai món|đổ nước|hóa đơn vat|mở cửa đến mấy giờ|gặp nhân viên|đặt hẹn giờ|đổi món hoặc thêm\/bớt|ghi chú không hành/.test(
      q
    )
  ) {
    return false;
  }

  const intent = detectTasteAndCravingIntent(q);
  return intent.hasAnyTasteOrFoodIntent;
}

function matchDishesForQuery(
  query: string,
  aiReplyText: string,
  availableItems: MenuItem[],
  cartItems: OrderItem[],
  explicitIds?: { id: string; reason: string }[],
  forceRecommend = false
): RecommendedDish[] {
  if (!forceRecommend && !isAskingForDishRecommendations(query)) {
    return [];
  }

  if (explicitIds && explicitIds.length > 0) {
    const explicitPicks = explicitIds
      .map(r => {
        const found = availableItems.find(m => m.id === r.id || m.name.toLowerCase() === r.id.toLowerCase());
        return found ? { item: found, reason: r.reason || '✨ AI đề xuất cho bạn' } : null;
      })
      .filter((x): x is RecommendedDish => x !== null);
    if (explicitPicks.length > 0) return explicitPicks.slice(0, 3);
  }

  const q = query.toLowerCase();
  const replyLower = aiReplyText.toLowerCase();

  // Nếu khách đang hỏi về món ăn và câu trả lời của AI có nhắc trực tiếp tên món -> đính kèm thẻ món đó
  const mentionedInReply: RecommendedDish[] = [];
  availableItems.forEach(item => {
    if (replyLower.includes(item.name.toLowerCase())) {
      mentionedInReply.push({
        item,
        reason: item.isBestSeller ? '🔥 Best-Seller được AI nhắc tới' : '✨ Món AI vừa tư vấn cho bạn',
      });
    }
  });
  if (mentionedInReply.length > 0) {
    return mentionedInReply.slice(0, 3);
  }

  let maxBudget: number | null = null;
  const kMatch = q.match(/(\d+)\s*k\b/);
  const vndMatch = q.match(/(\d{2,3})[.,]?000/);
  if (kMatch) maxBudget = parseInt(kMatch[1], 10) * 1000;
  else if (vndMatch) maxBudget = parseInt(vndMatch[1], 10) * 1000;
  else if (q.includes('rẻ') || q.includes('tiết kiệm')) maxBudget = 75000;

  const avoidBeef = q.includes('không bò') || q.includes('kiêng bò') || q.includes('dị ứng bò') || q.includes('chay');
  const avoidSeafood =
    q.includes('không hải sản') ||
    q.includes('không chứa hải sản') ||
    q.includes('dị ứng tôm') ||
    q.includes('dị ứng hải sản') ||
    q.includes('không tôm');
  const avoidPeanut = q.includes('đậu phộng') || q.includes('dị ứng đậu') || q.includes('không bơ đậu');
  const avoidSpicy = q.includes('không cay') || q.includes('ít cay');

  let pool = availableItems.filter(item => {
    const text = `${item.name} ${item.description} ${item.ingredients.join(' ')}`.toLowerCase();
    if (avoidBeef && text.includes('bò')) return false;
    if (avoidSeafood && (text.includes('tôm') || text.includes('hải sản') || text.includes('cá') || text.includes('mực'))) return false;
    if (avoidPeanut && (text.includes('đậu phộng') || text.includes('bơ đậu'))) return false;
    if (avoidSpicy && text.includes('cay')) return false;
    return true;
  });
  if (pool.length === 0) pool = availableItems;

  const intent = detectTasteAndCravingIntent(q);

  const scored = pool.map(item => {
    let score = 0;
    let reason = '✨ Gợi ý hợp khẩu vị của bạn';
    const text = `${item.name} ${item.description} ${item.ingredients.join(' ')}`.toLowerCase();

    if (item.isBestSeller) {
      score += 3;
      reason = '🔥 Best-Seller nổi bật nhất';
    }
    if (maxBudget !== null) {
      if (item.price <= maxBudget) {
        score += 6;
        reason = `💰 Trong tầm giá (${formatVND(item.price)})`;
      } else {
        score -= 5;
      }
    }

    if (intent.isSweet) {
      if (
        item.categoryId === 'cat-dessert' ||
        text.includes('ngọt') ||
        text.includes('bánh') ||
        text.includes('tiramisu') ||
        text.includes('kem') ||
        text.includes('trà đào')
      ) {
        score += 12;
        reason = '🍰 Vị ngọt dịu giúp thư giãn & nạp năng lượng';
      } else if (item.categoryId === 'cat-drink') {
        score += 8;
        reason = '🥤 Ngọt thanh mát lành, xua tan mệt mỏi';
      }
    }

    if (intent.isSourOrFresh) {
      if (
        item.categoryId === 'cat-drink' ||
        text.includes('cam') ||
        text.includes('đào') ||
        text.includes('sả') ||
        text.includes('salad') ||
        text.includes('gỏi')
      ) {
        score += 11;
        reason = '🍋 Vị chua thanh mát lạnh, đánh thức vị giác';
      }
    }

    if (intent.isSpicy) {
      if (text.includes('tiêu') || text.includes('cay') || text.includes('ớt') || text.includes('nướng')) {
        score += 11;
        reason = '🌶️ Vị cay nồng thơm lừng, kích thích vị giác';
      }
    }

    if (intent.isRichCreamy) {
      if (text.includes('bơ') || text.includes('phô mai') || text.includes('kem') || text.includes('wagyu') || text.includes('tiramisu')) {
        score += 11;
        reason = '🧀 Vị béo ngậy thơm mềm quyến rũ';
      }
    }

    if (intent.isCrispy) {
      if (text.includes('giòn') || text.includes('xối mỡ') || text.includes('chiên')) {
        score += 11;
        reason = '🍗 Lớp vỏ giòn rụm hấp dẫn';
      }
    }

    if (intent.isBitterAwake) {
      if (text.includes('cà phê') || text.includes('trà') || text.includes('tiramisu') || item.categoryId === 'cat-drink') {
        score += 11;
        reason = '☕ Hương cà phê & trà giúp tỉnh táo tức thì';
      }
    }

    if (intent.isHealthyLight) {
      if (item.categoryId === 'cat-starter' || text.includes('salad') || text.includes('cuốn') || text.includes('rau') || text.includes('cá hồi')) {
        score += 10;
        reason = avoidSeafood || avoidPeanut ? '🌿 Thanh đạm, an toàn cho dị ứng' : '🥗 Thanh đạm, nhẹ bụng (~280-350 kcal)';
      }
    }

    if (intent.isSavoryWarm) {
      if (item.categoryId === 'cat-main' || item.categoryId === 'cat-special' || text.includes('phở') || text.includes('cơm') || text.includes('bò')) {
        score += 10;
        reason = '🍜 Nóng hổi, đậm đà & ấm bụng';
      }
    }

    if (intent.isTiredOrStressed && !intent.isSweet) {
      if (item.categoryId === 'cat-dessert' || item.categoryId === 'cat-drink' || text.includes('phở') || text.includes('trà')) {
        score += 9;
        reason = '💙 Giúp hồi phục năng lượng & thư giãn tinh thần';
      }
    }

    if (intent.isCoupleOrGroup) {
      if (item.categoryId === 'cat-combo' || item.categoryId === 'cat-special' || item.isBestSeller) {
        score += 9;
        reason = '💑 Combo tiết kiệm cho nhóm & cặp đôi';
      }
    }

    q.split(/\s+/).filter(w => w.length >= 3).forEach(w => {
      if (text.includes(w)) score += 4;
    });
    if (cartItems.some(c => c.menuItemId === item.id)) score -= 2;

    return { item, score, reason };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map(({ item, reason }) => ({ item, reason }));
}

/**
 * Bộ não xử lý chính xác 20 kịch bản thuộc 5 nhóm câu hỏi thực tế của khách hàng + Mọi vị giác & hội thoại
 */
function handleCustomerScenarioOrFallback(
  query: string,
  context: {
    allMenuItems: MenuItem[];
    availableItems: MenuItem[];
    cartItems: OrderItem[];
    tableName: string;
    customerName?: string;
    vouchers: { code: string; description: string; discountType: 'percent' | 'fixed'; discountValue: number; minOrderValue: number; maxDiscount?: number; isActive: boolean }[];
    vouchersText: string;
    branchesText: string;
    activeOrder?: {
      id: string;
      sequenceNumber: number;
      status: string;
      total: number;
      items: OrderItem[];
    };
    onQuickAddToCart?: (item: MenuItem, quantity: number, note?: string) => void;
  }
): { reply: string; picks: RecommendedDish[]; actions?: ChatAction[]; handledDirectly: boolean } {
  const q = query.toLowerCase().trim();
  const { allMenuItems, availableItems, cartItems, tableName, vouchers, vouchersText, branchesText, activeOrder, onQuickAddToCart } = context;

  // =========================================================================
  // NHÓM 2.1: Đặt món trực tiếp qua tin nhắn ("Cho mình đặt 2 phần [Tên món] nhé")
  // =========================================================================
  const orderCmdMatch = q.match(/(?:cho mình đặt|mình đặt|đặt giúp mình|lấy cho mình|gọi cho mình|thêm)\s*(\d+)?\s*(?:phần|tô|đĩa|ly|suất|cái|món)?\s+(.+)/i);
  if (orderCmdMatch && !q.includes('làm sao') && !q.includes('được không') && !q.includes('hẹn giờ')) {
    const qty = orderCmdMatch[1] ? Math.max(1, parseInt(orderCmdMatch[1], 10)) : 1;
    const matchedDish = findDishByNameInQuery(query, allMenuItems);
    if (matchedDish) {
      if (!matchedDish.isAvailable) {
        const altPicks = availableItems
          .filter(m => m.categoryId === matchedDish.categoryId && m.id !== matchedDish.id)
          .slice(0, 2)
          .map(item => ({ item, reason: '✨ Món tương tự đang còn hàng' }));
        return {
          reply: `Rất tiếc món **${matchedDish.name}** hiện đang **Tạm hết hàng** trong ca này rồi ạ 😢. Bạn tham khảo giúp mình các món tương tự đang sẵn sàng phục vụ bên dưới nhé:`,
          picks: altPicks,
          handledDirectly: true,
        };
      }

      // Trích xuất ghi chú nếu khách nhắn kèm (VD: "không hành", "ít đá", "50% đường")
      const noteMatches: string[] = [];
      ['không hành', 'ít hành', 'không cay', 'ít cay', 'ít đá', 'không đá', '50% đường', '70% đường', 'ít đường', 'không đường'].forEach(n => {
        if (q.includes(n)) noteMatches.push(n);
      });
      const extractedNote = noteMatches.join(', ');

      if (onQuickAddToCart) {
        onQuickAddToCart(matchedDish, qty, extractedNote);
      }

      return {
        reply: `✅ Mình đã thêm ngay **${qty} × ${matchedDish.name}** (${formatVND(matchedDish.price * qty)})${extractedNote ? ` kèm ghi chú **"${extractedNote}"**` : ''} vào Giỏ hàng của bạn tại **${tableName}** rồi nhé!\n\nBạn có thể bấm nút **"Xem Giỏ hàng & Đặt đơn"** bên dưới để xác nhận gửi xuống bếp hoặc tiếp tục chọn thêm món.`,
        picks: [{ item: matchedDish, reason: `🛒 Đã thêm ${qty} phần vào giỏ` }],
        actions: [{ type: 'open_cart', label: '🛒 Xem Giỏ hàng & Đặt đơn' }],
        handledDirectly: true,
      };
    }
  }

  // =========================================================================
  // NHÓM 1.5: Kiểm tra tồn kho món ("Món [Tên món] còn hàng không, hay hết rồi?")
  // =========================================================================
  if (q.includes('còn hàng không') || q.includes('hết rồi') || q.includes('còn không') || q.includes('hết món')) {
    const targetDish = findDishByNameInQuery(query, allMenuItems);
    if (targetDish) {
      if (targetDish.isAvailable) {
        return {
          reply: `🟢 Món **${targetDish.name}** (${formatVND(targetDish.price)}) hiện **ĐANG CÒN HÀNG** và bếp sẵn sàng chế biến ngay bạn nhé! Bạn có thể bấm **"+ Chọn món"** bên dưới để tùy chỉnh size/topping hoặc nhắn *"Cho mình đặt 1 phần ${targetDish.name}"* để mình thêm thẳng vào giỏ hàng giúp bạn:`,
          picks: [{ item: targetDish, reason: '🟢 Đang còn hàng • Sẵn sàng phục vụ' }],
          handledDirectly: true,
        };
      } else {
        const alternatives = availableItems
          .filter(m => m.categoryId === targetDish.categoryId)
          .slice(0, 2)
          .map(item => ({ item, reason: '🟢 Đang còn hàng thay thế' }));
        return {
          reply: `🔴 Dạ món **${targetDish.name}** hiện đang **TẠM HẾT HÀNG** trong hôm nay ạ. Mình gợi ý bạn thử sang các món cùng nhóm đang còn hàng tươi ngon bên dưới nhé:`,
          picks: alternatives,
          handledDirectly: true,
        };
      }
    }

    const outOfStock = allMenuItems.filter(m => !m.isAvailable);
    return {
      reply:
        outOfStock.length === 0
          ? `🟢 Tin vui cho bạn! Hôm nay **toàn bộ ${availableItems.length} món** trong thực đơn của DineFlow đều **ĐANG CÒN HÀNG** đầy đủ. Bạn thích ăn món nào cứ chọn thoải mái nhé!`
          : `Hiện tại quán có **${availableItems.length} món đang còn hàng** và ${outOfStock.length} món tạm hết (${outOfStock.map(m => m.name).join(', ')}). Dưới đây là các món Best-Seller đang sẵn sàng phục vụ ngay:`,
      picks: availableItems.filter(m => m.isBestSeller).slice(0, 3).map(item => ({ item, reason: '🟢 Đang còn hàng' })),
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 1.1: Xem toàn bộ thực đơn ("Quán hôm nay có những món gì / gửi mình xem menu với?")
  // =========================================================================
  if (
    q.includes('có những món gì') ||
    q.includes('xem menu') ||
    q.includes('xem thực đơn') ||
    q.includes('menu của quán') ||
    q.includes('thực đơn hôm nay')
  ) {
    const byCat = [
      { id: 'cat-starter', title: '🥗 Khai vị & Salad' },
      { id: 'cat-main', title: '🍜 Món chính' },
      { id: 'cat-special', title: '🥩 Đặc sản Bếp trưởng' },
      { id: 'cat-combo', title: '🍱 Combo tiết kiệm' },
      { id: 'cat-drink', title: '🥤 Đồ uống' },
      { id: 'cat-dessert', title: '🍰 Tráng miệng' },
    ]
      .map(cat => {
        const list = availableItems.filter(m => m.categoryId === cat.id);
        if (list.length === 0) return null;
        return `**${cat.title}**: ${list.map(m => `${m.name} (${formatVND(m.price)})`).join(' • ')}`;
      })
      .filter(Boolean)
      .join('\n');

    return {
      reply: `📋 **Thực đơn hôm nay của DineFlow** đang có **${availableItems.length} món** tươi ngon chia theo các nhóm sau:\n\n${byCat}\n\nMình đính kèm 3 món nổi bật nhất bên dưới để bạn bấm chọn nhanh nhé:`,
      picks: availableItems.filter(m => m.isBestSeller).slice(0, 3).map(item => ({ item, reason: '🔥 Món tiêu biểu của quán' })),
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 1.2: Món bán chạy nhất ("Món nào bán chạy nhất (best-seller) ở quán vậy?")
  // =========================================================================
  if (q.includes('bán chạy nhất') || q.includes('best-seller') || q.includes('best seller') || q.includes('ngon nhất ở quán') || q.includes('món gì ngon nhất')) {
    const bestSellers = availableItems.filter(m => m.isBestSeller);
    const listText = bestSellers.map((m, idx) => `${idx + 1}. **${m.name}** (${formatVND(m.price)})`).join('\n');
    return {
      reply: `🏆 Top những món **Best-Seller bán chạy nhất** tại DineFlow được hơn 90% thực khách yêu thích gồm:\n${listText}\n\nBạn có thể bấm **"+ Chọn món"** ngay trên thẻ bên dưới để thưởng thức nhé:`,
      picks: bestSellers.slice(0, 3).map(item => ({ item, reason: '🔥 Best-Seller số 1 tại DineFlow' })),
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 1.3: Đi 2 người / nhóm 4 người gọi combo nào tiết kiệm
  // =========================================================================
  if (q.includes('2 người') || q.includes('hai người') || q.includes('4 người') || q.includes('bốn người') || q.includes('nhóm') || q.includes('combo nào')) {
    const isFour = q.includes('4') || q.includes('bốn') || q.includes('nhóm');
    const picks = matchDishesForQuery('combo 2 người đặc sản best seller', '', availableItems, cartItems, undefined, true);
    const total = picks.reduce((s, p) => s + p.item.price, 0);
    return {
      reply: isFour
        ? `👨‍👩‍👧‍👦 Đi **nhóm 4 người** để vừa no nê vừa tiết kiệm nhất, bạn nên gọi kết hợp **2 Combo/Món chính đặc sản + 1 Khai vị chia sẻ + Trà trái cây**, sau đó áp thêm mã giảm giá **\`WELCOME20\`** (giảm 20% cho đơn từ 200k) hoặc **\`VIPDINE\`** (giảm 100.000₫ cho đơn từ 500k)!\n\nDưới đây là 3 lựa chọn cực kỳ kinh tế cho nhóm bạn:`
        : `💑 Đi **2 người** thì gọi theo set **1 Món chính thượng hạng + 1 Combo/Món chính + Đồ uống mát lạnh** là vừa đẹp và tiết kiệm nhất (tổng khoảng **${formatVND(total)}**, áp dụng ngay mã **\`WELCOME20\`** được giảm thêm 20% tới 50.000₫):`,
      picks,
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 1.4: Món chay, ít cay, không chứa hải sản / đậu phộng (Dị ứng)
  // =========================================================================
  if (q.includes('món chay') || q.includes('không chứa hải sản') || q.includes('đậu phộng') || q.includes('dị ứng') || (q.includes('ít cay') && q.includes('hải sản'))) {
    const safePicks = matchDishesForQuery(query, '', availableItems, cartItems, undefined, true);
    return {
      reply: `🌿 **DineFlow hoàn toàn đáp ứng được chế độ ăn kiêng & chống dị ứng của bạn!**\n• Các món của quán đều có thể tùy chỉnh **Không cay / Ít cay**, **Bỏ hành**, **Không dùng sốt đậu phộng** hoặc **Không hải sản**.\n• Khi bấm vào một món bất kỳ, bạn chỉ cần tick chọn vào mục **"Tùy chỉnh nguyên liệu / Bỏ thành phần dị ứng"** hoặc ghi chú trực tiếp cho bếp (hệ thống KDS của bếp sẽ tô đỏ cảnh báo dị ứng riêng cho đĩa của bạn).\n\nDưới đây là các món thanh đạm, không cay và an toàn nhất cho bạn:`,
      picks: safePicks,
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 2.2: Ghi chú không hành, ít đá, 50% đường, thêm topping/trân châu
  // =========================================================================
  if (q.includes('ghi chú') || q.includes('không hành') || q.includes('ít đá') || q.includes('50% đường') || q.includes('trân châu') || q.includes('topping')) {
    return {
      reply: `📝 **Hoàn toàn được bạn nhé!** Khi đặt món tại DineFlow, bạn có 2 cách cực tiện để tùy chỉnh khẩu vị:\n1. **Trên thẻ món ăn**: Bấm vào món muốn gọi → Chọn **Kích cỡ (Size)**, tick chọn **Topping / Món ăn kèm**, bấm bỏ các nguyên liệu không ăn được (**Không hành, Không cay...**) và gõ yêu cầu riêng như **"Ít đá, 50% đường, để riêng sốt"** vào ô Ghi chú cho bếp.\n2. **Đặt nhanh qua Chat AI**: Bạn chỉ cần nhắn *"Cho mình đặt 1 Trà Đào Cam Sả ít đá 50% đường"*, mình sẽ tự động lưu kèm ghi chú vào giỏ hàng cho bạn!`,
      picks: [],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 2.3: Đổi món hoặc thêm/bớt số lượng trong đơn vừa chọn
  // =========================================================================
  if (q.includes('đổi món') || q.includes('thêm/bớt số lượng') || q.includes('sửa đơn') || q.includes('bớt món')) {
    return {
      reply: `🔄 Để **đổi món hoặc thêm/bớt số lượng**, bạn làm theo 2 trường hợp sau nhé:\n• **Trường hợp 1 (Món đang ở trong Giỏ hàng)**: Bạn bấm vào thanh **Giỏ hàng** dưới đáy màn hình, dùng nút **\`+\` / \`-\`** để tăng giảm số lượng hoặc bấm biểu tượng thùng rác để xóa món.\n• **Trường hợp 2 (Đơn đã bấm Gửi xuống Bếp)**:\n  - Nếu muốn **gọi thêm món mới**: Bạn cứ chọn món trên menu và bấm Đặt món như bình thường, hệ thống sẽ **tự động gộp món mới vào đơn hiện tại** của ${tableName} theo thời gian thực!\n  - Nếu muốn **đổi/bớt món vừa gửi**: Hãy bấm nút **"🔔 Gọi nhân viên"** bên dưới để nhân viên hỗ trợ điều chỉnh phiếu bếp ngay lập tức khi bếp chưa nấu nhé!`,
      picks: [],
      actions: [
        { type: 'open_cart', label: '🛒 Mở Giỏ hàng' },
        { type: 'call_staff', label: '🔔 Gọi nhân viên hỗ trợ đổi món' },
      ],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 2.4: Đặt hẹn giờ giao ("Có thể đặt hẹn giờ giao vào lúc 12h trưa nay không?")
  // =========================================================================
  if (q.includes('hẹn giờ') || q.includes('12h trưa') || q.includes('giao vào lúc') || q.includes('đặt trước')) {
    const timeMatch = query.match(/(\d{1,2}\s*(?:h|giờ)(?:\s*\d{1,2})?(?:\s*trưa|chiều|tối|sáng)?)/i);
    const timeLabel = timeMatch ? timeMatch[1] : 'khung giờ bạn mong muốn';
    return {
      reply: `⏰ **Dạ hoàn toàn được ạ!** DineFlow hỗ trợ đặt hẹn giờ chuẩn bị món và giao đúng **${timeLabel}**.\n• Khi đặt món trong Giỏ hàng, bạn chỉ cần ghi chú vào phần thông tin: **"Hẹn giờ nhận lúc ${timeLabel}"** (kèm địa chỉ & SĐT nếu giao tận nơi).\n• Bếp trưởng sẽ căn đúng thời gian để chế biến ngay trước giờ hẹn 15–20 phút, đảm bảo khi món tới tay bạn vẫn còn nóng hổi thơm ngon nhất!`,
      picks: [],
      actions: [{ type: 'open_cart', label: '🛒 Mở Giỏ hàng để đặt trước' }],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 3.2: Tổng tiền đơn sau khi áp mã giảm giá là bao nhiêu?
  // =========================================================================
  if (q.includes('sau khi áp mã') || (q.includes('tổng tiền') && q.includes('mã')) || q.includes('áp mã là bao nhiêu')) {
    const rawSubtotal =
      cartItems.length > 0
        ? cartItems.reduce((s, i) => s + i.price * i.quantity, 0)
        : activeOrder
        ? activeOrder.total
        : 0;

    if (rawSubtotal === 0) {
      return {
        reply: `🛒 Hiện tại Giỏ hàng của bạn đang trống (0₫). Khi bạn chọn món vào giỏ:\n• Nếu đơn từ **100.000₫**: Áp mã **\`DINEFLOW10K\`** giảm ngay **10.000₫**.\n• Nếu đơn từ **200.000₫**: Áp mã **\`WELCOME20\`** giảm **20%** (tối đa **50.000₫**).\n• Nếu đơn từ **500.000₫**: Áp mã **\`VIPDINE\`** giảm ngay **100.000₫**.\nBạn hãy chọn vài món yêu thích vào giỏ rồi hỏi lại mình, mình sẽ tính số tiền chính xác sau giảm giá cho bạn nhé!`,
        picks: availableItems.filter(m => m.isBestSeller).slice(0, 2).map(item => ({ item, reason: '🔥 Chọn vào giỏ để tính thử' })),
        handledDirectly: true,
      };
    }

    // Tìm mã giảm giá tốt nhất áp dụng được cho rawSubtotal
    let bestCode = '';
    let bestDiscount = 0;
    vouchers
      .filter(v => v.isActive && rawSubtotal >= v.minOrderValue)
      .forEach(v => {
        const disc =
          v.discountType === 'percent'
            ? Math.min((rawSubtotal * v.discountValue) / 100, v.maxDiscount || Infinity)
            : v.discountValue;
        if (disc > bestDiscount) {
          bestDiscount = disc;
          bestCode = v.code;
        }
      });

    const finalTotal = Math.max(0, rawSubtotal - bestDiscount);
    return {
      reply:
        bestDiscount > 0
          ? `🧮 Mình đã tính chi tiết hóa đơn hiện tại của bạn:\n• **Tạm tính**: **${formatVND(rawSubtotal)}**\n• **Mã ưu đãi tốt nhất áp dụng được**: \`${bestCode}\` (Giảm **-${formatVND(bestDiscount)}**)\n• 👉 **Tổng tiền thanh toán sau khi áp mã**: **${formatVND(finalTotal)}**\n\nBạn mở Giỏ hàng và nhập mã \`${bestCode}\` để nhận ưu đãi này ngay nhé!`
          : `🧮 Tổng đơn hiện tại của bạn là **${formatVND(rawSubtotal)}**. Bạn chỉ cần gọi thêm **${formatVND(100000 - rawSubtotal)}** nữa để đủ mức tối thiểu 100.000₫ và áp dụng mã **\`DINEFLOW10K\`** (giảm 10.000₫), hoặc đạt 200.000₫ để áp mã **\`WELCOME20\`** (giảm 20%) nhé!`,
      picks: [],
      actions: [{ type: 'open_cart', label: '🛒 Mở Giỏ hàng để áp mã' }],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 3.3: Đơn tối thiểu bao nhiêu tiền thì được giao hàng / miễn phí ship?
  // =========================================================================
  if (q.includes('đơn tối thiểu') || q.includes('tối thiểu bao nhiêu') || q.includes('miễn phí ship') || q.includes('freeship')) {
    return {
      reply: `🚚 **Chính sách đơn tối thiểu, Freeship & Mã giảm giá tại DineFlow**:\n• **Đơn giao hàng tối thiểu**: Chỉ từ **50.000₫**.\n• **Miễn phí giao hàng (Freeship 0₫)**: Áp dụng tự động cho mọi đơn hàng từ **150.000₫** trở lên trong bán kính **5km** (dưới 150.000₫ phí ship chỉ từ 15.000₫ – 25.000₫).\n• **Mức đơn tối thiểu để áp mã Voucher**:\n${vouchersText}`,
      picks: [],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 3.1: Hôm nay quán có mã giảm giá hay chương trình khuyến mãi nào không?
  // =========================================================================
  if (q.includes('voucher') || q.includes('giảm giá') || q.includes('khuyến mãi') || q.includes('ưu đãi')) {
    return {
      reply: `🎟️ Hôm nay DineFlow đang có các chương trình **Mã giảm giá & Freeship** cực hời dành cho bạn:\n${vouchersText}\n• 🚚 **Ưu đãi Freeship**: Miễn phí ship 100% cho đơn từ **150.000₫** (bán kính 5km).\n💡 Bạn chỉ cần nhập mã vào ô **"Mã giảm giá"** trong Giỏ hàng trước khi bấm Đặt món nhé!`,
      picks: [],
      actions: [{ type: 'open_cart', label: '🛒 Mở Giỏ hàng nhập mã ngay' }],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 4.1: Giao về địa chỉ [Địa chỉ] thì phí ship bao nhiêu và mất bao lâu?
  // =========================================================================
  if (q.includes('phí ship') || q.includes('giao về') || q.includes('mất khoảng bao lâu') || q.includes('ship bao nhiêu')) {
    return {
      reply: `🛵 **Thông tin phí giao hàng & Thời gian dự kiến của DineFlow**:\n• **Thời gian chuẩn bị & giao tới nơi**: Khoảng **20 – 30 phút** (bếp chế biến nóng hổi trong 10–12 phút và shipper giao tốc hành từ chi nhánh gần bạn nhất: Quận 1, Quận 3 hoặc Bình Thạnh).\n• **Phí giao hàng**:\n  - Dưới 3km: **15.000₫**\n  - Từ 3km – 6km: **25.000₫**\n  - 🎁 **Đặc biệt**: **MIỄN PHÍ SHIP (0₫)** cho tất cả đơn hàng từ **150.000₫** trở lên!`,
      picks: [],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 4.2: Đơn hàng của mình đang làm hay shipper lấy hàng rồi / tiến độ đơn?
  // =========================================================================
  if (
    q.includes('đang làm hay') ||
    q.includes('shipper lấy hàng') ||
    q.includes('tiến độ') ||
    q.includes('đơn hàng của mình') ||
    q.includes('khi nào xong') ||
    q.includes('bao lâu có món')
  ) {
    if (!activeOrder) {
      return {
        reply: `📋 Hiện tại tại **${tableName}** bạn chưa gửi đơn hàng nào xuống bếp${cartItems.length > 0 ? ` (nhưng bạn đang có **${cartItems.length} món trong Giỏ hàng** chờ xác nhận đặt)` : ''}. Hãy bấm gửi đơn trong Giỏ hàng để bếp bắt đầu chế biến và theo dõi tiến độ thời gian thực nhé!`,
        picks: [],
        actions: cartItems.length > 0 ? [{ type: 'open_cart', label: '🛒 Mở Giỏ hàng gửi đơn ngay' }] : undefined,
        handledDirectly: true,
      };
    }

    const statusMap: Record<string, string> = {
      pending_confirm: '🟡 Đang chờ nhân viên xác nhận đơn',
      received: '🔵 Nhà hàng đã tiếp nhận và chuyển phiếu vào Bếp',
      preparing: '🍳 Đầu bếp đang trực tiếp chế biến các món của bạn',
      item_completed: '🟢 Bếp ĐÃ NẤU XONG toàn bộ món — Nhân viên/Shipper đang nhận món để giao tới bạn!',
      serving: '🛵 Nhân viên / Shipper đang trên đường mang món tới cho bạn',
      served: '✅ Toàn bộ món ăn đã được giao & phục vụ hoàn tất',
    };
    const doneItems = activeOrder.items.filter(i => i.status === 'ready' || i.status === 'served').length;
    const itemBreakdown = activeOrder.items
      .map(
        i =>
          `  - ${i.quantity}× ${i.name}: **${
            i.status === 'served'
              ? '✓ Đã giao'
              : i.status === 'ready'
              ? '🟢 Đã nấu xong (chờ giao)'
              : i.status === 'preparing'
              ? '🔵 Bếp đang nấu'
              : '🟡 Chờ chế biến'
          }**`
      )
      .join('\n');

    return {
      reply: `📦 **Trạng thái thời gian thực — Đơn ${formatSTT(activeOrder.sequenceNumber)} (${tableName})**:\n• **Tiến trình chung**: ${statusMap[activeOrder.status] || activeOrder.status}\n• **Tiến độ món**: Đã hoàn thành **${doneItems}/${activeOrder.items.length} món**\n${itemBreakdown}`,
      picks: [],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 4.3: Nhập nhầm địa chỉ / số điện thoại nhận hàng, đổi lại được không?
  // =========================================================================
  if (q.includes('nhập nhầm') || q.includes('đổi địa chỉ') || q.includes('số điện thoại nhận hàng') || q.includes('sai địa chỉ') || q.includes('sai số điện thoại')) {
    return {
      reply: `📍 **Dạ đổi lại được ngay bạn nhé!**\n• Nếu đơn hàng chưa xuất khỏi quầy điều phối, bạn chỉ cần **nhắn trực tiếp Địa chỉ mới & Số điện thoại đúng** vào khung chat này, hoặc bấm nút **"🔔 Gọi nhân viên cập nhật thông tin"** bên dưới.\n• Bộ phận điều phối đơn của DineFlow sẽ cập nhật lại ngay trên phiếu giao hàng để đảm bảo món ăn đến đúng tay bạn!`,
      picks: [],
      actions: [{ type: 'call_staff', label: '🔔 Gọi nhân viên đổi Địa chỉ / SĐT ngay' }],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 5.1: Hình thức thanh toán (COD, VietQR, Ví điện tử, Thẻ POS)
  // =========================================================================
  if (q.includes('hình thức thanh toán') || q.includes('thanh toán khi nhận hàng') || q.includes('cod') || q.includes('ví điện tử') || q.includes('chuyển khoản') || q.includes('thanh toán nào')) {
    return {
      reply: `💳 **DineFlow hỗ trợ đa dạng tất cả các phương thức thanh toán tiện lợi nhất**:\n1. **Tiền mặt tại bàn / Thanh toán khi nhận hàng (COD)**: Trả tiền mặt trực tiếp cho nhân viên hoặc shipper khi nhận đủ món.\n2. **Chuyển khoản VietQR tự động 24/7**: Hệ thống tự động tạo mã QR chuẩn số tiền và nội dung đơn hàng, quét bằng mọi ứng dụng Ngân hàng.\n3. **Ví điện tử & Thẻ POS**: Hỗ trợ MoMo, ZaloPay, VNPay, Apple Pay và quẹt thẻ ATM/Visa/Mastercard qua máy POS cầm tay.`,
      picks: [],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 5.2: Muốn hủy đơn vừa đặt có được không?
  // =========================================================================
  if (q.includes('hủy đơn') || q.includes('huỷ đơn')) {
    if (!activeOrder) {
      return {
        reply: `Hiện tại bạn chưa có đơn hàng nào đã gửi xuống bếp nên không cần hủy đơn nhé. Nếu bạn muốn xóa các món đang chọn nhầm trong Giỏ hàng, bạn chỉ cần mở Giỏ hàng và bấm nút xóa là xong!`,
        picks: [],
        handledDirectly: true,
      };
    }

    const canCancelEasily = activeOrder.status === 'pending_confirm' || activeOrder.status === 'received';
    return {
      reply: canCancelEasily
        ? `✅ Đơn **${formatSTT(activeOrder.sequenceNumber)}** của bạn hiện mới ở bước **Tiếp nhận** (bếp chưa bắt đầu chế biến) nên **CÓ THỂ HỦY ĐƠN NGAY** mà không mất phí!\nBạn hãy bấm nút **"🔔 Yêu cầu nhân viên hủy đơn"** bên dưới để nhân viên xác nhận hủy phiếu trên hệ thống ngay lập tức nhé.`
        : `⚠️ Đơn **${formatSTT(activeOrder.sequenceNumber)}** của bạn hiện đang được bếp chế biến (**${activeOrder.status}**). Theo quy định F&B, các món đã lên chảo sẽ hạn chế hủy; tuy nhiên bạn hãy bấm nút **"🔔 Gọi nhân viên hỗ trợ"** bên dưới ngay để quản lý ca kiểm tra và hỗ trợ phương án tốt nhất cho bạn nhé!`,
      picks: [],
      actions: [{ type: 'call_staff', label: '🔔 Gọi nhân viên hỗ trợ Hủy đơn' }],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 5.3: Đơn giao tới bị thiếu món / sai món / đổ nước
  // =========================================================================
  if (q.includes('thiếu món') || q.includes('sai món') || q.includes('đổ nước') || q.includes('nguội') || q.includes('khiếu nại')) {
    return {
      reply: `🙏 **DineFlow thành thật xin lỗi bạn vì sự cố đáng tiếc này!** Trải nghiệm của bạn luôn là ưu tiên số 1 của nhà hàng.\n\n**Cam kết xử lý ngay lập tức của DineFlow**:\n1. **Làm lại & Giao bù món mới 100% miễn phí** trong vòng **15 – 20 phút** (hoặc đổi ngay tại bàn).\n2. **Hoàn tiền 100% giá trị món gặp sự cố** nếu bạn không muốn chờ giao lại.\n3. Gửi tặng bạn mã Voucher **\`VIPDINE\` / \`DINEFLOW10K\`** cho lần dùng bữa tiếp theo để tạ lỗi.\n\n👉 Bạn vui lòng bấm nút **"🔔 Gọi Quản lý / Nhân viên xử lý khẩn cấp"** bên dưới để bộ phận CSKH ưu tiên giải quyết trong 30 giây nhé!`,
      picks: [],
      actions: [{ type: 'call_staff', label: '🔔 Gọi Quản lý xử lý sự cố ngay' }],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 5.4: Xuất hóa đơn đỏ / Hóa đơn VAT cho công ty
  // =========================================================================
  if (q.includes('vat') || q.includes('hóa đơn đỏ') || q.includes('hoá đơn đỏ') || q.includes('hóa đơn công ty') || q.includes('xuất hóa đơn')) {
    return {
      reply: `🧾 **DineFlow hỗ trợ xuất Hóa đơn điện tử GTGT (VAT) 100% cho doanh nghiệp & công ty!**\nĐể xuất hóa đơn VAT trong ngày, bạn chỉ cần thực hiện 1 trong 2 cách:\n1. **Nhắn trực tiếp thông tin vào khung chat này** theo cú pháp:\n   • Tên công ty:\n   • Mã số thuế (MST):\n   • Địa chỉ đăng ký kinh doanh:\n   • Email nhận hóa đơn điện tử & Mã đơn hàng:\n2. Hoặc bấm **"🔔 Gọi nhân viên"** khi thanh toán để thu ngân nhập thông tin xuất hóa đơn VAT gửi thẳng về Email của bạn!`,
      picks: [],
      actions: [{ type: 'call_staff', label: '🔔 Gọi thu ngân hỗ trợ xuất VAT' }],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // NHÓM 5.5: Quán mở cửa đến mấy giờ? Có thể gặp nhân viên tư vấn trực tiếp không?
  // =========================================================================
  if (q.includes('mở cửa') || q.includes('mấy giờ đóng cửa') || q.includes('gặp nhân viên') || q.includes('tư vấn trực tiếp') || q.includes('wifi') || q.includes('địa chỉ')) {
    return {
      reply: `🏢 **Thời gian mở cửa & Hỗ trợ trực tiếp tại DineFlow**:\n${branchesText}\n• 📶 **Wi-Fi miễn phí tại quán**: \`DineFlow_Guest\` (Mật khẩu: \`DineFlow@2026\`)\n• 👨‍🍳 **Gặp nhân viên tư vấn trực tiếp**: Bạn chỉ cần bấm nút **"🔔 Gọi nhân viên tư vấn trực tiếp"** ngay bên dưới, nhân viên phục vụ ca sẽ có mặt tại **${tableName}** (hoặc kết nối qua hotline) trong tích tắc!`,
      picks: [],
      actions: [{ type: 'call_staff', label: '🔔 Gọi nhân viên tư vấn trực tiếp' }],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // Tính toán / Chia tiền hóa đơn (VD: "450k chia 3 người")
  // =========================================================================
  const splitMatch = q.match(/(\d+(?:[.,]\d+)?)\s*(k|nghìn|ngàn|đ|vnd)?\s*chia\s*(?:cho\s*)?(\d+)/);
  if (splitMatch) {
    let amount = parseFloat(splitMatch[1].replace(',', '.'));
    if (splitMatch[2]?.startsWith('k') || splitMatch[2]?.startsWith('ngh') || splitMatch[2]?.startsWith('ngà') || amount < 10000) {
      amount = amount * 1000;
    }
    const people = Math.max(1, parseInt(splitMatch[3], 10));
    const perPerson = Math.round(amount / people);
    return {
      reply: `🧮 Với tổng số tiền **${formatVND(amount)}** chia đều cho **${people} người**, mỗi người sẽ đóng khoảng **${formatVND(perPerson)}** nhé!`,
      picks: [],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // Hỏi về Calo / Dinh dưỡng / Healthy
  // =========================================================================
  if (q.includes('calo') || q.includes('kcal') || q.includes('dinh dưỡng') || q.includes('giảm cân') || q.includes('eat clean')) {
    const picks = matchDishesForQuery('healthy thanh đạm salad', '', availableItems, cartItems, undefined, true);
    return {
      reply: `🥗 Về mặt dinh dưỡng: Một bữa ăn cân bằng nên dao động từ **450 – 650 kcal** với tỷ lệ đạm sạch kết hợp chất xơ từ rau củ tươi. Tại DineFlow, các món Gỏi cuốn/Salad chỉ khoảng **220 – 320 kcal/phần**, còn Phở bò/Món chính khoảng **480 – 590 kcal**. Dưới đây là 3 lựa chọn lành mạnh nhất cho bạn:`,
      picks,
      handledDirectly: true,
    };
  }

  // =========================================================================
  // Hỏi Món rẻ nhất / Đắt nhất
  // =========================================================================
  if (q.includes('rẻ nhất') || q.includes('thấp nhất')) {
    const sorted = [...availableItems].sort((a, b) => a.price - b.price);
    const cheapest = sorted.slice(0, 3);
    return {
      reply: `💰 Món có mức giá tiết kiệm nhất trong thực đơn hiện tại là **${cheapest[0]?.name}** (${formatVND(cheapest[0]?.price || 0)}). Dưới đây là 3 món ngon giá mềm nhất quán:`,
      picks: cheapest.map(item => ({ item, reason: `💰 Giá chỉ ${formatVND(item.price)}` })),
      handledDirectly: true,
    };
  }
  if (q.includes('đắt nhất') || q.includes('cao cấp') || q.includes('sang trọng') || q.includes('vip')) {
    const sorted = [...availableItems].sort((a, b) => b.price - a.price);
    const luxury = sorted.slice(0, 3);
    return {
      reply: `👑 Nếu bạn muốn thưởng thức ẩm thực thượng hạng, **${luxury[0]?.name}** (${formatVND(luxury[0]?.price || 0)}) là tuyệt phẩm đáng thử nhất của bếp trưởng DineFlow:`,
      picks: luxury.map(item => ({ item, reason: '👑 Tuyệt phẩm Thượng hạng' })),
      handledDirectly: true,
    };
  }

  // =========================================================================
  // Chào hỏi / Hỏi AI là ai / Kể chuyện cười
  // =========================================================================
  if (/^(hi|hello|alo|ê|ơi|chào|xin chào|chào bạn|chào ai|hey)\b/.test(q) && q.split(/\s+/).length <= 5) {
    return {
      reply: `Chào bạn! 👋 Rất vui được đồng hành cùng bạn tại **${tableName}**. Bạn đang muốn xem thực đơn, tìm món hợp vị giác (ngọt, chua mát, cay nồng, ấm bụng...), kiểm tra mã giảm giá, theo dõi tiến độ đơn hay cần hỗ trợ gì cứ nhắn tự nhiên nhé!`,
      picks: [],
      handledDirectly: true,
    };
  }

  if (q.includes('bạn là ai') || q.includes('tên gì') || q.includes('làm được gì') || q.includes('hỏi gì cũng biết')) {
    return {
      reply: `Mình là **Trợ Lý Ảo AI DineFlow** — trợ lý thông minh "hỏi gì cũng biết" dành riêng cho thực khách! 🤖🍽️\nMình có thể giúp bạn xử lý ngay 5 nhóm nhu cầu:\n1. **Thực đơn & Gợi ý món**: Tư vấn theo vị giác (ngọt, chua, cay, béo, thanh đạm), kiểm tra món còn/hết hàng, gợi ý combo 2–4 người, lọc dị ứng.\n2. **Đặt món & Ghi chú**: Đặt món trực tiếp qua chat, ghi chú ít đá/50% đường/không hành, hẹn giờ giao.\n3. **Giá & Khuyến mãi**: Tra mã Voucher, Freeship và tính tổng tiền sau khi áp mã.\n4. **Giao hàng & Theo dõi**: Báo phí ship, thời gian giao, kiểm tra đơn bếp đang nấu hay đã xong.\n5. **Thanh toán & Hỗ trợ**: Hướng dẫn COD/VietQR, hủy đơn, xử lý sự cố thiếu món, xuất hóa đơn VAT và gọi nhân viên trực tiếp!`,
      picks: [],
      handledDirectly: true,
    };
  }

  // =========================================================================
  // Phân tích chi tiết từng Vị giác (Ngọt, Chua, Cay, Béo, Giòn, Đắng, Ấm nóng, Thanh đạm) & Tâm trạng (Mệt mỏi, Stress...)
  // =========================================================================
  const intent = detectTasteAndCravingIntent(q);
  const picks = matchDishesForQuery(query, '', availableItems, cartItems, undefined, intent.hasAnyTasteOrFoodIntent);

  if (intent.isTiredOrStressed && intent.isSweet) {
    return {
      reply: `Thương bạn quá! 💙 Khi cơ thể đang mệt mỏi, một chút **vị ngọt dịu** sẽ giúp não bộ tiết dopamine & serotonin, xua tan căng thẳng và nạp lại năng lượng cực nhanh. Mình chọn ngay cho bạn các món bánh ngọt & thức uống ngọt thanh tuyệt ngon dưới đây nhé:`,
      picks,
      handledDirectly: true,
    };
  }

  if (intent.isTiredOrStressed) {
    return {
      reply: `Nghe bạn nói mệt mà mình xót ghê! 💙 Lúc đang uể oải thế này, bạn đừng để bụng đói nhé. Một bát nước dùng nóng hổi ấm bụng hoặc một món tráng miệng/trà trái cây ngọt mát sẽ giúp bạn tỉnh táo và dễ chịu hơn rất nhiều. Mình gợi ý cho bạn mấy món giúp phục hồi sức lực nhanh nhất tại quán nhé:`,
      picks,
      handledDirectly: true,
    };
  }

  if (intent.isSweet) {
    return {
      reply: `🍰 Bạn đang thèm **vị ngọt** đúng không? Những món có vị ngọt dịu, thơm mềm từ kem phô mai, cacao hoặc trái cây tươi dưới đây chắc chắn sẽ chiều chuộng vị giác của bạn:`,
      picks,
      handledDirectly: true,
    };
  }

  if (intent.isSourOrFresh) {
    return {
      reply: `🍋 Nếu bạn thích **vị chua thanh, tươi mát** để kích thích vị giác và giải nhiệt, đây là những lựa chọn sảng khoái nhất trong thực đơn hôm nay:`,
      picks,
      handledDirectly: true,
    };
  }

  if (intent.isSpicy) {
    return {
      reply: `🌶️ Dành cho tín đồ mê **vị cay nồng & đậm đà**! Hương thơm nồng của tiêu xanh và gia vị đặc trưng trong các món dưới đây sẽ khiến bạn xuýt xoa ngay từ miếng đầu tiên:`,
      picks,
      handledDirectly: true,
    };
  }

  if (intent.isRichCreamy) {
    return {
      reply: `🧀 Nếu bạn yêu thích **vị béo ngậy, thơm mềm**, những món có sốt bơ, kem phô mai Mascarpone hoặc vân mỡ bò Wagyu tan chảy dưới đây là chân ái:`,
      picks,
      handledDirectly: true,
    };
  }

  if (intent.isCrispy) {
    return {
      reply: `🍗 Bạn thích cảm giác **giòn rụm** vui miệng? Hãy thử ngay các món có lớp da/vỏ giòn tan bên ngoài nhưng vẫn mềm mọng bên trong này nhé:`,
      picks,
      handledDirectly: true,
    };
  }

  if (intent.isBitterAwake) {
    return {
      reply: `☕ Để tìm chút **hương vị cà phê / trà đậm đà** giúp tỉnh táo tinh thần, mình đặc biệt gợi ý cho bạn các món sau:`,
      picks,
      handledDirectly: true,
    };
  }

  if (intent.isSavoryWarm) {
    return {
      reply: `🍜 Để làm ấm chiếc bụng đói bằng **hương vị đậm đà, nóng hổi**, bếp trưởng DineFlow gợi ý cho bạn 3 món chính giàu dinh dưỡng và no lâu dưới đây:`,
      picks,
      handledDirectly: true,
    };
  }

  if (picks.length > 0) {
    const total = picks.reduce((s, p) => s + p.item.price, 0);
    return {
      reply: `Dựa trên khẩu vị và mong muốn của bạn, mình gợi ý 3 món rất đáng thử dưới đây (tổng tham khảo nếu gọi cả 3 món là **${formatVND(total)}**):`,
      picks,
      handledDirectly: true,
    };
  }

  return {
    reply: `Mình vẫn đang lắng nghe bạn đây! 😊 Bạn có thể hỏi mình bất kỳ câu hỏi nào về **thực đơn, gợi ý món theo vị giác (ngọt, chua, cay, béo, giòn, ấm bụng), đặt món kèm ghi chú, kiểm tra mã giảm giá, phí giao hàng, thanh toán, xuất hóa đơn VAT** hoặc bấm chọn nhanh các câu hỏi mẫu bên dưới nhé!`,
    picks: [],
    handledDirectly: false,
  };
}

/**
 * Kết nối LLM AI thực thụ kết hợp Bộ xử lý 20 kịch bản nhà hàng thông minh
 */
async function askRealOmniscientAI(
  query: string,
  history: ChatMessage[],
  context: {
    allMenuItems: MenuItem[];
    availableItems: MenuItem[];
    cartItems: OrderItem[];
    tableName: string;
    customerName?: string;
    vouchers: { code: string; description: string; discountType: 'percent' | 'fixed'; discountValue: number; minOrderValue: number; maxDiscount?: number; isActive: boolean }[];
    vouchersText: string;
    branchesText: string;
    activeOrderText: string;
    activeOrder?: {
      id: string;
      sequenceNumber: number;
      status: string;
      total: number;
      items: OrderItem[];
    };
    customApiKey?: string;
    onQuickAddToCart?: (item: MenuItem, quantity: number, note?: string) => void;
  }
): Promise<{ reply: string; picks: RecommendedDish[]; actions?: ChatAction[] }> {
  // 1. Kiểm tra nếu câu hỏi khớp chính xác với 20 kịch bản nghiệp vụ nhà hàng hoặc vị giác -> Phản hồi chuẩn xác 100% kèm hành động trực tiếp (thêm vào giỏ, tính voucher, kiểm tra tồn kho, gọi nhân viên)
  const localResult = handleCustomerScenarioOrFallback(query, context);
  if (localResult.handledDirectly) {
    return {
      reply: localResult.reply,
      picks: localResult.picks,
      actions: localResult.actions,
    };
  }

  const { availableItems, cartItems, tableName, customerName, vouchersText, branchesText, activeOrderText, customApiKey } = context;

  const menuSummary = availableItems
    .map(
      m =>
        `- [ID: ${m.id}] ${m.name}: ${formatVND(m.price)} (${m.description}; Nguyên liệu: ${m.ingredients.join(', ')}; ${m.isBestSeller ? 'Best-Seller' : 'Món ngon'})`
    )
    .join('\n');

  const cartSummary =
    cartItems.length > 0
      ? cartItems.map(c => `${c.quantity}x ${c.name} (${formatVND(c.price * c.quantity)})`).join(', ')
      : 'Trống';

  const systemInstruction = `Bạn là Trợ Lý Ảo AI Thông Minh ("Hỏi gì cũng biết") của nhà hàng DineFlow, đang phục vụ thực khách (${customerName || 'Khách quý'}) ngồi tại ${tableName}.
Phong cách của bạn: Thông minh, tự nhiên, hóm hỉnh, chân thực như ChatGPT/Gemini, trả lời bằng tiếng Việt.
Dữ liệu thời gian thực của nhà hàng DineFlow:
- Thực đơn hiện có:
${menuSummary}
- Giỏ hàng hiện tại của khách: ${cartSummary}
- Trạng thái đơn hàng tại bàn: ${activeOrderText}
- Mã giảm giá Voucher đang hoạt động:
${vouchersText}
- Chi nhánh nhà hàng:
${branchesText}
- Chính sách giao hàng: Đơn tối thiểu 50.000đ, Freeship 0đ cho đơn từ 150.000đ (bán kính 5km), thời gian giao 20-30 phút.
- Thanh toán: COD/Tiền mặt, VietQR tự động, Ví điện tử (MoMo, ZaloPay, VNPay), Thẻ POS. Có hỗ trợ xuất hóa đơn đỏ VAT cho công ty.`;

  // 2. Thử gọi Google Gemini API nếu có API Key
  const envKey = import.meta.env.VITE_GEMINI_API_KEY;
  const geminiKey = (customApiKey || (typeof envKey === 'string' && !envKey.startsWith('your-') ? envKey : '') || '').trim();

  if (geminiKey) {
    try {
      const recentTurns = history.slice(-6).map(m => ({
        role: m.sender === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }],
      }));

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [...recentTurns, { role: 'user', parts: [{ text: query }] }],
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (replyText) {
          const picks = matchDishesForQuery(query, replyText, availableItems, cartItems);
          return { reply: replyText, picks };
        }
      }
    } catch {
      // ignore
    }
  }

  // 3. Thử gọi Cloud LLM miễn phí cho các câu hỏi kiến thức ngoài lề bất kỳ
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    const messagesPayload = [
      { role: 'system', content: systemInstruction },
      ...history.slice(-6).map(m => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      })),
      { role: 'user', content: query },
    ];

    const res = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages: messagesPayload,
        temperature: 0.7,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      const replyText = data?.choices?.[0]?.message?.content?.trim();
      if (replyText && replyText.length > 5) {
        const picks = matchDishesForQuery(query, replyText, availableItems, cartItems);
        return { reply: replyText, picks };
      }
    }
  } catch {
    // ignore
  }

  return {
    reply: localResult.reply,
    picks: localResult.picks,
    actions: localResult.actions,
  };
}

export const TroLyAmThucAI: React.FC<TroLyAmThucAIProps> = ({
  menuItems,
  cartItems,
  tableName,
  customerName,
  onSelectItem,
  onQuickAddToCart,
  onOpenCart,
  onCallStaff,
}) => {
  const { vouchers, branches, orders, activeTableId } = useRestaurant();
  const availableItems = useMemo(() => menuItems.filter(m => m.isAvailable), [menuItems]);
  const [selectedMood, setSelectedMood] = useState<QuickMoodKey | null>(null);
  const [selectedFaqCat, setSelectedFaqCat] = useState<string>('menu');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [inputQuery, setInputQuery] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [customApiKey, setCustomApiKey] = useState<string>(() => localStorage.getItem('df_gemini_api_key') || '');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const vouchersText = useMemo(
    () =>
      vouchers
        .filter(v => v.isActive)
        .map(v => `• Mã \`${v.code}\`: ${v.description} (Đơn tối thiểu ${formatVND(v.minOrderValue)})`)
        .join('\n'),
    [vouchers]
  );

  const branchesText = useMemo(
    () => branches.map(b => `• **${b.name}**: ${b.address} (Mở cửa: ${b.openHours} • Hotline: ${b.phone})`).join('\n'),
    [branches]
  );

  const activeOrder = useMemo(
    () => orders.find(o => o.tableId === activeTableId && o.status !== 'paid' && o.status !== 'cancelled'),
    [orders, activeTableId]
  );

  const activeOrderText = useMemo(() => {
    if (!activeOrder) return `Bàn ${tableName} hiện chưa gửi đơn hàng nào xuống bếp.`;
    return `Đơn ${formatSTT(activeOrder.sequenceNumber)} tại ${tableName} đang ở trạng thái "${activeOrder.status}" với ${activeOrder.items.length} món (Tổng: ${formatVND(activeOrder.total)}).`;
  }, [activeOrder, tableName]);

  // Gợi ý nhanh trên thanh Banner chỉ hiển thị khi khách chủ động bấm vào 1 chip khẩu vị
  const inlinePicks = useMemo(() => {
    if (!selectedMood) return [];
    const moodObj = QUICK_MOODS.find(m => m.key === selectedMood);
    if (!moodObj) return [];
    return matchDishesForQuery(moodObj.prompt, '', availableItems, cartItems, undefined, true);
  }, [selectedMood, availableItems, cartItems]);

  const createInitialMessages = (): ChatMessage[] => [
    {
      id: 'ai-welcome',
      sender: 'ai',
      text: `Xin chào ${customerName || `quý khách tại ${tableName}`}! 👋 Mình là **Trợ Lý Ảo AI DineFlow**.\n\nBạn có thể trò chuyện với mình hoặc hỏi bất kỳ câu hỏi nào thuộc 5 nhóm hỗ trợ:\n• **1. Thực đơn & Gợi ý món** (theo vị ngọt/chua/cay, combo 2–4 người, món chay/dị ứng, kiểm tra còn hàng)\n• **2. Đặt món & Tùy chỉnh** (đặt món ngay qua chat, ghi chú không hành/ít đá/50% đường, hẹn giờ giao)\n• **3. Giá cả & Khuyến mãi** (mã giảm giá, freeship, tính tổng tiền sau khi áp mã)\n• **4. Giao hàng & Theo dõi đơn** (phí ship, thời gian giao, kiểm tra tiến độ bếp nấu)\n• **5. Thanh toán & Hỗ trợ sau đặt** (COD/VietQR, hủy đơn, xử lý thiếu/sai món, xuất hóa đơn VAT)`,
      timestamp: Date.now(),
    },
  ];

  const [messages, setMessages] = useState<ChatMessage[]>(createInitialMessages);

  useEffect(() => {
    if (isChatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isChatOpen, isThinking]);

  const handleSendMessage = async (customText?: string) => {
    const textToSend = (customText ?? inputQuery).trim();
    if (!textToSend || isThinking) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: Date.now(),
    };
    const updatedHistory = [...messages, userMsg];
    setMessages(updatedHistory);
    if (!customText) setInputQuery('');
    setIsThinking(true);

    const result = await askRealOmniscientAI(textToSend, updatedHistory, {
      allMenuItems: menuItems,
      availableItems,
      cartItems,
      tableName,
      customerName,
      vouchers,
      vouchersText,
      branchesText,
      activeOrderText,
      activeOrder,
      customApiKey,
      onQuickAddToCart,
    });

    const aiMsg: ChatMessage = {
      id: `ai-${Date.now()}`,
      sender: 'ai',
      text: result.reply,
      recommendations: result.picks,
      actions: result.actions,
      timestamp: Date.now(),
    };
    setMessages(prev => [...prev, aiMsg]);
    setIsThinking(false);
  };

  const currentFaqGroup = FAQ_CATEGORIES.find(c => c.id === selectedFaqCat) || FAQ_CATEGORIES[0];

  return (
    <>
      {/* 1. Khu vực Gợi ý AI thông minh hiển thị trực tiếp trên giao diện Khách hàng */}
      <div className="container" style={{ marginTop: '18px' }}>
        <div
          style={{
            background: 'linear-gradient(135deg, #ffffff 0%, #fff5eb 60%, rgba(191, 231, 234, 0.35) 100%)',
            borderRadius: '22px',
            border: '1.5px solid #f2c79e',
            padding: '18px 20px',
            boxShadow: '0 6px 20px rgba(212, 103, 67, 0.08)',
          }}
        >
          {/* Header khu vực AI với đúng Icon Đĩa + Dao Nĩa đính kèm */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: '#FFEAD3',
                  border: '1.5px solid #E89B5B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 10px rgba(212, 103, 67, 0.18)',
                  flexShrink: 0,
                }}
              >
                <AiPlateIcon size={30} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#3d1e12', margin: 0 }}>
                    Trợ Lý Ảo AI DineFlow — Hỏi Gì Cũng Biết
                  </h3>
                  <span
                    style={{
                      background: '#BFE7EA',
                      color: '#164e63',
                      fontSize: '0.64rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '999px',
                    }}
                  >
                    AI TRỰC TUYẾN 24/7
                  </span>
                </div>
                <p style={{ fontSize: '0.78rem', color: '#8c624c', margin: '2px 0 0 0' }}>
                  Tư vấn thực đơn theo vị giác, đặt món qua chat, tra mã giảm giá, theo dõi đơn & hỗ trợ khách hàng
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsChatOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 18px',
                borderRadius: '999px',
                background: 'linear-gradient(135deg, #D46743, #E89B5B)',
                color: '#ffffff',
                fontSize: '0.82rem',
                fontWeight: 800,
                boxShadow: '0 4px 12px rgba(212, 103, 67, 0.25)',
              }}
            >
              <AiPlateIcon size={18} inverted />
              <span>Trò chuyện với Trợ lý AI</span>
            </button>
          </div>

          {/* Dải Chips chọn khẩu vị / tâm trạng 1-click (Bấm vào mới hiện món gợi ý, bấm lại để thu gọn) */}
          <div
            style={{
              display: 'flex',
              gap: '8px',
              overflowX: 'auto',
              paddingBottom: selectedMood ? '10px' : '2px',
              marginBottom: selectedMood ? '12px' : '0',
            }}
          >
            {QUICK_MOODS.map(mood => {
              const active = selectedMood === mood.key;
              return (
                <button
                  key={mood.key}
                  type="button"
                  onClick={() => setSelectedMood(prev => (prev === mood.key ? null : mood.key))}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 14px',
                    borderRadius: '999px',
                    fontSize: '0.78rem',
                    fontWeight: active ? 800 : 600,
                    background: active ? '#D46743' : '#ffffff',
                    color: active ? '#ffffff' : '#3d1e12',
                    border: active ? '1px solid #D46743' : '1px solid #f2d2b3',
                    whiteSpace: 'nowrap',
                    boxShadow: active ? '0 3px 10px rgba(212, 103, 67, 0.22)' : 'none',
                  }}
                >
                  {mood.icon}
                  <span>{mood.label}</span>
                </button>
              );
            })}
          </div>

          {/* 3 Thẻ món ăn do AI đề xuất (chỉ hiện khi khách bấm chọn 1 chip khẩu vị) */}
          {inlinePicks.length > 0 && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '12px',
              }}
            >
              {inlinePicks.map(({ item, reason }) => (
                <div
                  key={item.id}
                  onClick={() => onSelectItem(item)}
                  style={{
                    background: '#ffffff',
                    borderRadius: '16px',
                    border: '1px solid #f2d2b3',
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    cursor: 'pointer',
                    transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                    boxShadow: '0 2px 8px rgba(61, 30, 18, 0.04)',
                  }}
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    style={{
                      width: '64px',
                      height: '64px',
                      borderRadius: '12px',
                      objectFit: 'cover',
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        color: '#D46743',
                        background: '#FFEAD3',
                        display: 'inline-block',
                        padding: '1px 7px',
                        borderRadius: '999px',
                        marginBottom: '4px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '100%',
                      }}
                    >
                      {reason}
                    </div>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: '0.88rem',
                        color: '#3d1e12',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.name}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: '4px',
                      }}
                    >
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 800,
                          fontSize: '0.85rem',
                          color: 'var(--primary)',
                        }}
                      >
                        {formatVND(item.price)}
                      </span>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          color: '#D46743',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '2px',
                        }}
                      >
                        <Plus size={13} /> Chọn
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Nút Floating mở Trợ lý ảo AI ở góc phải dưới màn hình Khách hàng */}
      <button
        type="button"
        onClick={() => setIsChatOpen(true)}
        style={{
          position: 'fixed',
          bottom: cartItems.length > 0 ? '88px' : '24px',
          right: '22px',
          zIndex: 85,
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '8px 16px 8px 10px',
          borderRadius: '999px',
          background: 'linear-gradient(135deg, #D46743 0%, #E89B5B 100%)',
          color: '#ffffff',
          fontWeight: 800,
          fontSize: '0.84rem',
          boxShadow: '0 10px 25px rgba(212, 103, 67, 0.38)',
          border: '2px solid #FFEAD3',
        }}
        title="Trợ lý ảo AI DineFlow — Hỏi gì cũng biết"
      >
        <span
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            background: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
          }}
        >
          <AiPlateIcon size={24} />
        </span>
        <span>Trợ lý AI</span>
      </button>

      {/* 3. Modal Chat Trợ lý Ảo AI Toàn Năng */}
      {isChatOpen && (
        <div className="modal-overlay" onClick={() => setIsChatOpen(false)}>
          <div
            className="modal-content"
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: '560px',
              width: '100%',
              height: '680px',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              borderRadius: '24px',
              overflow: 'hidden',
            }}
          >
            {/* Header Chat AI */}
            <div
              style={{
                padding: '14px 18px',
                background: 'linear-gradient(135deg, #D46743, #E89B5B)',
                color: '#ffffff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '50%',
                    background: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 3px 10px rgba(61, 30, 18, 0.25)',
                    flexShrink: 0,
                  }}
                >
                  <AiPlateIcon size={28} />
                </div>
                <div>
                  <div style={{ fontWeight: 900, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>Trợ Lý Ảo AI DineFlow</span>
                    <span
                      style={{
                        fontSize: '0.62rem',
                        background: 'rgba(255, 234, 211, 0.25)',
                        padding: '2px 7px',
                        borderRadius: '999px',
                        fontWeight: 800,
                      }}
                    >
                      HỎI GÌ CŨNG BIẾT
                    </span>
                  </div>
                  <div style={{ fontSize: '0.73rem', color: '#FFEAD3' }}>
                    ● AI thông minh thời gian thực • Hỗ trợ đầy đủ 5 nhóm nghiệp vụ khách hàng
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  onClick={() => setShowKeyInput(v => !v)}
                  style={{
                    color: '#FFEAD3',
                    padding: '6px',
                    borderRadius: '8px',
                    background: showKeyInput ? 'rgba(255,255,255,0.2)' : 'transparent',
                  }}
                  title="Cấu hình Gemini API Key riêng (Tùy chọn)"
                >
                  <KeyRound size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setMessages(createInitialMessages())}
                  style={{ color: '#FFEAD3', padding: '6px', borderRadius: '8px' }}
                  title="Làm mới cuộc trò chuyện"
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsChatOpen(false)}
                  style={{ color: '#ffffff', padding: '6px', borderRadius: '8px' }}
                  title="Đóng"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Thanh nhập Gemini API Key tùy chọn */}
            {showKeyInput && (
              <div
                style={{
                  padding: '10px 16px',
                  background: '#fff5eb',
                  borderBottom: '1px solid #f2d2b3',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.76rem',
                }}
              >
                <KeyRound size={14} color="#D46743" />
                <input
                  type="password"
                  value={customApiKey}
                  onChange={e => {
                    setCustomApiKey(e.target.value);
                    localStorage.setItem('df_gemini_api_key', e.target.value);
                  }}
                  placeholder="Nhập Gemini API Key (để trống vẫn dùng AI tích hợp sẵn)..."
                  className="form-input"
                  style={{ padding: '5px 10px', fontSize: '0.76rem', height: '30px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowKeyInput(false)}
                  className="btn btn-primary btn-sm"
                  style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                >
                  Lưu
                </button>
              </div>
            )}

            {/* Danh sách tin nhắn */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '16px',
                background: '#fffaf4',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              {messages.map(msg => (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', maxWidth: '92%' }}>
                    {msg.sender === 'ai' && (
                      <div
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '50%',
                          background: '#ffffff',
                          border: '1px solid #f2d2b3',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: '2px',
                        }}
                      >
                        <AiPlateIcon size={20} />
                      </div>
                    )}

                    <div
                      style={{
                        padding: '11px 14px',
                        borderRadius:
                          msg.sender === 'user'
                            ? '16px 16px 4px 16px'
                            : '16px 16px 16px 4px',
                        background:
                          msg.sender === 'user'
                            ? 'linear-gradient(135deg, #D46743, #E89B5B)'
                            : '#ffffff',
                        color: msg.sender === 'user' ? '#ffffff' : '#3d1e12',
                        border: msg.sender === 'user' ? 'none' : '1px solid #f2d2b3',
                        fontSize: '0.84rem',
                        lineHeight: 1.55,
                        whiteSpace: 'pre-line',
                        boxShadow: '0 2px 8px rgba(61, 30, 18, 0.05)',
                      }}
                    >
                      {renderFormattedText(msg.text)}
                    </div>
                  </div>

                  {/* Nút hành động nhanh đính kèm (Mở giỏ hàng / Gọi nhân viên hỗ trợ) */}
                  {msg.actions && msg.actions.length > 0 && (
                    <div
                      style={{
                        marginTop: '8px',
                        paddingLeft: msg.sender === 'ai' ? '38px' : '0',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      {msg.actions.map((act, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (act.type === 'open_cart' && onOpenCart) {
                              setIsChatOpen(false);
                              onOpenCart();
                            } else if (act.type === 'call_staff' && onCallStaff) {
                              setIsChatOpen(false);
                              onCallStaff();
                            }
                          }}
                          className="btn btn-primary btn-sm"
                          style={{
                            borderRadius: '999px',
                            padding: '6px 14px',
                            fontSize: '0.76rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          {act.type === 'open_cart' ? <ShoppingBag size={13} /> : <Bell size={13} />}
                          <span>{act.label}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Thẻ món ăn gợi ý đính kèm trong câu trả lời của AI */}
                  {msg.recommendations && msg.recommendations.length > 0 && (
                    <div
                      style={{
                        marginTop: '8px',
                        paddingLeft: msg.sender === 'ai' ? '38px' : '0',
                        width: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      {msg.recommendations.map(({ item, reason }) => (
                        <div
                          key={item.id}
                          style={{
                            background: '#ffffff',
                            borderRadius: '14px',
                            border: '1px solid #f2d2b3',
                            padding: '9px 11px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            boxShadow: '0 2px 6px rgba(61, 30, 18, 0.04)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                            <img
                              src={item.image}
                              alt={item.name}
                              style={{
                                width: '50px',
                                height: '50px',
                                borderRadius: '10px',
                                objectFit: 'cover',
                                flexShrink: 0,
                              }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: '0.66rem',
                                  fontWeight: 800,
                                  color: '#D46743',
                                }}
                              >
                                {reason}
                              </div>
                              <div
                                style={{
                                  fontWeight: 800,
                                  fontSize: '0.84rem',
                                  color: '#3d1e12',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {item.name}
                              </div>
                              <div
                                style={{
                                  fontFamily: 'var(--font-mono)',
                                  fontSize: '0.8rem',
                                  fontWeight: 800,
                                  color: 'var(--primary)',
                                }}
                              >
                                {formatVND(item.price)}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setIsChatOpen(false);
                              onSelectItem(item);
                            }}
                            className="btn btn-primary btn-sm"
                            style={{
                              borderRadius: '999px',
                              padding: '6px 12px',
                              fontSize: '0.75rem',
                              flexShrink: 0,
                            }}
                          >
                            <Plus size={13} /> Chọn món
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {isThinking && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '50%',
                      background: '#ffffff',
                      border: '1px solid #f2d2b3',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <AiPlateIcon size={20} />
                  </div>
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: '14px',
                      background: '#ffffff',
                      border: '1px solid #f2d2b3',
                      fontSize: '0.8rem',
                      color: '#8c624c',
                    }}
                  >
                    ✨ Trợ lý AI đang xử lý yêu cầu của bạn...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Bộ câu hỏi mẫu chia theo 5 nhóm kịch bản khách hàng */}
            <div
              style={{
                padding: '8px 14px',
                background: '#fff5eb',
                borderTop: '1px solid #f2d2b3',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              {/* Tabs chọn 1 trong 5 nhóm câu hỏi */}
              <div style={{ display: 'flex', gap: '5px', overflowX: 'auto' }}>
                {FAQ_CATEGORIES.map(cat => {
                  const isAct = selectedFaqCat === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedFaqCat(cat.id)}
                      style={{
                        padding: '3px 10px',
                        borderRadius: '999px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        background: isAct ? '#D46743' : '#FFEAD3',
                        color: isAct ? '#ffffff' : '#3d1e12',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Danh sách câu hỏi thuộc nhóm đang chọn */}
              <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '2px' }}>
                {currentFaqGroup.questions.map((qText, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendMessage(qText)}
                    style={{
                      padding: '5px 11px',
                      borderRadius: '999px',
                      background: '#ffffff',
                      border: '1px solid #f2d2b3',
                      color: '#3d1e12',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <HelpCircle size={12} color="#D46743" />
                    <span>{qText}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Ô nhập tin nhắn */}
            <form
              onSubmit={e => {
                e.preventDefault();
                handleSendMessage();
              }}
              style={{
                padding: '12px 14px',
                background: '#ffffff',
                borderTop: '1px solid #f2d2b3',
                display: 'flex',
                gap: '8px',
              }}
            >
              <input
                type="text"
                value={inputQuery}
                onChange={e => setInputQuery(e.target.value)}
                placeholder="Hỏi thực đơn, đặt 2 phần món..., kiểm tra mã giảm giá, phí ship, VAT..."
                className="form-input"
                style={{
                  borderRadius: '999px',
                  fontSize: '0.84rem',
                  background: '#fffaf4',
                }}
              />
              <button
                type="submit"
                disabled={!inputQuery.trim() || isThinking}
                className="btn btn-primary"
                style={{
                  borderRadius: '999px',
                  padding: '0 16px',
                  flexShrink: 0,
                }}
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
