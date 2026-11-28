<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ContactInquiryMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $senderName,
        public string $senderEmail,
        public ?string $senderPhone,
        public string $subjectLine,
        public string $messageBody,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            replyTo: [$this->senderEmail],
            subject: "[Grandview Inquiry] {$this->subjectLine}",
        );
    }

    public function content(): Content
    {
        return new Content(
            htmlString: nl2br(e(
                "Name: {$this->senderName}\n".
                "Email: {$this->senderEmail}\n".
                ($this->senderPhone ? "Phone: {$this->senderPhone}\n" : '').
                "\nMessage:\n{$this->messageBody}"
            )),
        );
    }
}
