<?php

namespace App;

enum RoomStatus: string
{
    case Available = 'available';
    case Occupied = 'occupied';
    case Reserved = 'reserved';
    case Cleaning = 'cleaning';
    case Maintenance = 'maintenance';
}
