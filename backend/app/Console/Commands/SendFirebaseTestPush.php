<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Kreait\Firebase\Contract\Messaging;
use Throwable;

class SendFirebaseTestPush extends Command
{
    protected $signature = 'dineflow:send-test-push {email} {--send : Send one generic test notification per registered device}';

    protected $description = 'Preview or send a generic Firebase test push to a local review account';

    public function handle(): int
    {
        if (! app()->environment('local')) {
            $this->error('This command is for local development.');

            return self::FAILURE;
        }
        $user = DB::table('users')->where('email', $this->argument('email'))->where('status', 'active')->sole();
        $devices = DB::table('push_devices')->where('user_id', $user->id)->get();
        $this->info('Registered devices: '.$devices->count());
        if (! $this->option('send')) {
            return self::SUCCESS;
        }
        if (! config('dineflow.push_enabled')) {
            $this->error('Configure DINEFLOW_PUSH_ENABLED after Firebase setup.');

            return self::FAILURE;
        }
        try {
            foreach ($devices as $device) {
                app(Messaging::class)->send([
                    'token' => Crypt::decryptString($device->token),
                    'notification' => ['title' => 'DineFlow', 'body' => 'Thông báo thử nghiệm đã sẵn sàng.'],
                    'data' => ['type' => 'test'],
                ]);
            }
        } catch (Throwable) {
            $this->error('Push delivery failed. Check Firebase and the registered device.');

            return self::FAILURE;
        }
        $this->info('Test push accepted by FCM.');

        return self::SUCCESS;
    }
}
