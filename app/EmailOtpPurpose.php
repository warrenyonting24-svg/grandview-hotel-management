<?php

namespace App;

enum EmailOtpPurpose: string
{
    case Login = 'login';
    case EnableTwoFactor = 'enable_two_factor';
    case DisableTwoFactor = 'disable_two_factor';
}
