<?php

namespace App\Orders;

class PreparationEstimate
{
    public static function calculate(array $samples, int $ahead, int $elapsed): array
    {
        $durations = [];
        $completed = [];
        foreach ($samples as $sample) {
            if ($sample['duration'] > 0 && $sample['duration'] <= 14400) {
                $durations[] = $sample['duration'];
                $completed[] = $sample['completed'];
            }
        }
        $count = count($durations);
        if ($count < 3) {
            return ['minutes' => null, 'samples' => $count, 'basis' => 'insufficient_history'];
        }
        sort($completed);
        $intervals = [];
        for ($index = 1; $index < count($completed); $index++) {
            $interval = $completed[$index] - $completed[$index - 1];
            if ($interval > 0 && $interval <= 3600) {
                $intervals[] = $interval;
            }
        }
        $preparation = self::median($durations);
        $throughput = $intervals === [] ? $preparation : self::median($intervals);

        return [
            'minutes' => (int) ceil((max(0, $ahead) * $throughput + max(60, $preparation - max(0, $elapsed))) / 60),
            'samples' => $count, 'basis' => 'branch_preparation_and_completion_intervals_7d',
        ];
    }

    private static function median(array $values): float
    {
        sort($values);
        $middle = intdiv(count($values), 2);

        return count($values) % 2 === 1 ? $values[$middle] : ($values[$middle - 1] + $values[$middle]) / 2;
    }
}
