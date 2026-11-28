<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class SensitiveActionVerificationNotification extends Notification
{
    use Queueable;

    public function __construct(
        public readonly string $code,
        public readonly string $actionDescription,
    ) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Grandview HMS Security Verification Code')
            ->greeting('Hello, '.$notifiable->name)
            ->line('A sensitive administrative action has been initiated on your Grandview Hotel & Suites account:')
            ->line('**Action:** '.$this->actionDescription)
            ->line('Your one-time verification code is:')
            ->line('## '.$this->code)
            ->line('This code expires in 10 minutes. If you did not initiate this action, please immediately review your account and notify system administration.')
            ->salutation('Grandview Hotel & Suites Security');
    }
}
