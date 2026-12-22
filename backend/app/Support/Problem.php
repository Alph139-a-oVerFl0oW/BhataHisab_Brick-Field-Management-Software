<?php

namespace App\Support;

use RuntimeException;

/** A problem the user can fix. The message is shown on the form, in the user's language. */
class Problem extends RuntimeException
{
    public function __construct(string $text, array $values = [])
    {
        parent::__construct(Khata::say($text, $values));
    }
}
