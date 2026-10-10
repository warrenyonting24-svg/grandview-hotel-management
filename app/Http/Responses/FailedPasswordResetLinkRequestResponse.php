<?php

namespace App\Http\Responses;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Laravel\Fortify\Contracts\FailedPasswordResetLinkRequestResponse as FailedPasswordResetLinkRequestResponseContract;
use Symfony\Component\HttpFoundation\Response;

class FailedPasswordResetLinkRequestResponse implements FailedPasswordResetLinkRequestResponseContract
{
    /**
     * The response status language key.
     */
    protected ?string $status;

    /**
     * Create a new response instance.
     *
     * @return void
     */
    public function __construct(?string $status = null)
    {
        $this->status = $status;
    }

    /**
     * Create an HTTP response that represents the object.
     *
     * @param  Request  $request
     * @return Response
     */
    public function toResponse($request)
    {
        // If throttled, let the user know they need to wait
        if ($this->status === Password::RESET_THROTTLED) {
            return $request->wantsJson()
                ? new JsonResponse(['message' => trans($this->status)], 429)
                : back()->withInput($request->only('email'))->withErrors(['email' => trans($this->status)]);
        }

        // To prevent user account enumeration, always return the standard success message
        $message = trans(Password::RESET_LINK_SENT);

        return $request->wantsJson()
            ? new JsonResponse(['message' => $message], 200)
            : back()->with('status', $message);
    }
}
