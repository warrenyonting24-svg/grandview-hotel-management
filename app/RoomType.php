<?php

namespace App;

enum RoomType: string
{
    case Single = 'single';
    case Double = 'double';
    case Twin = 'twin';
    case Deluxe = 'deluxe';
    case Suite = 'suite';
}
