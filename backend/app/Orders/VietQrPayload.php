<?php

namespace App\Orders;

final class VietQrPayload
{
    public static function make(string $bin, string $account, int $amount, string $reference): string
    {
        abort_unless(preg_match('/\A\d{6}\z/', $bin) && preg_match('/\A\d{1,19}\z/', $account)
            && $amount > 0 && preg_match('/\A[A-Z0-9]{1,25}\z/', $reference), 503, 'Bank details are not configured.');
        $beneficiary = self::field('00', $bin).self::field('01', $account);
        $merchant = self::field('00', 'A000000727').self::field('01', $beneficiary).self::field('02', 'QRIBFTTA');
        $payload = self::field('00', '01').self::field('01', '12').self::field('38', $merchant)
            .self::field('53', '704').self::field('54', (string) $amount).self::field('58', 'VN')
            .self::field('62', self::field('08', $reference)).'6304';
        $crc = 0xFFFF;
        foreach (str_split($payload) as $byte) {
            $crc ^= ord($byte) << 8;
            for ($bit = 0; $bit < 8; $bit++) {
                $crc = ($crc & 0x8000) !== 0 ? (($crc << 1) ^ 0x1021) & 0xFFFF : ($crc << 1) & 0xFFFF;
            }
        }

        return $payload.strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
    }

    private static function field(string $id, string $value): string
    {
        return $id.str_pad((string) strlen($value), 2, '0', STR_PAD_LEFT).$value;
    }
}
