<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->string('id', 50)->primary();
            $table->string('name', 100);
            $table->string('icon_name', 50)->nullable();
            $table->integer('display_order')->default(0);
            $table->boolean('active')->default(true);
        });

        Schema::create('menu_items', function (Blueprint $table) {
            $table->string('id', 50)->primary();
            $table->string('category_id', 50);
            $table->foreign('category_id')->references('id')->on('categories');
            $table->string('name', 200);
            $table->unsignedInteger('price');
            $table->text('description')->nullable();
            $table->string('image', 500)->nullable();
            $table->boolean('is_available')->default(true);
            $table->boolean('is_best_seller')->default(false);
            $table->boolean('is_new')->default(false);
            $table->unsignedTinyInteger('discount_percent')->nullable();
            $table->timestamps();
        });

        Schema::create('branch_menu_items', function (Blueprint $table) {
            $table->string('branch_id', 50);
            $table->foreign('branch_id')->references('id')->on('branches')->cascadeOnDelete();
            $table->string('menu_item_id', 50);
            $table->foreign('menu_item_id')->references('id')->on('menu_items')->cascadeOnDelete();
            $table->boolean('is_available')->default(true);
            $table->unsignedInteger('price')->nullable();
            $table->primary(['branch_id', 'menu_item_id']);
        });

        foreach (['ingredients', 'sizes', 'toppings'] as $type) {
            Schema::create('menu_item_'.$type, function (Blueprint $table) use ($type) {
                $table->id();
                $table->string('menu_item_id', 50);
                $table->foreign('menu_item_id')->references('id')->on('menu_items')->cascadeOnDelete();
                $table->string('name', 150);
                if ($type !== 'ingredients') {
                    $table->unsignedInteger('price')->default(0);
                }
                $table->smallInteger('sort_order')->default(0);
            });
        }
    }

    public function down(): void
    {
        foreach (['menu_item_toppings', 'menu_item_sizes', 'menu_item_ingredients', 'branch_menu_items', 'menu_items', 'categories'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
