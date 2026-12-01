<?php

namespace Tests\Unit;

use App\Orders\PreparationEstimate;
use PHPUnit\Framework\TestCase;

class PreparationEstimateTest extends TestCase
{
    public function test_estimate_uses_preparation_history_and_completion_intervals(): void
    {
        $samples = [
            ['duration' => 600, 'completed' => 1200],
            ['duration' => 660, 'completed' => 1320],
            ['duration' => 540, 'completed' => 1440],
        ];
        $this->assertSame(11, PreparationEstimate::calculate($samples, 2, 180)['minutes']);
        $this->assertSame(1, PreparationEstimate::calculate($samples, 0, 900)['minutes']);
    }

    public function test_missing_history_and_invalid_durations_do_not_invent_wait_times(): void
    {
        $this->assertNull(PreparationEstimate::calculate([], 10, 0)['minutes']);
        $result = PreparationEstimate::calculate([
            ['duration' => -1, 'completed' => 100],
            ['duration' => 20000, 'completed' => 200],
            ['duration' => 600, 'completed' => 300],
        ], 10, 0);
        $this->assertNull($result['minutes']);
        $this->assertSame(1, $result['samples']);
    }
}
