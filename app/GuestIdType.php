<?php

namespace App;

enum GuestIdType: string
{
    case NationalId = 'national_id';
    case Passport = 'passport';
    case DriverLicense = 'driver_license';
    case Other = 'other';
}
