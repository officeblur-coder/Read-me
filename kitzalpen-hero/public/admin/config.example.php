<?php
/** copy to config.php and set a long random key; it is only used once, to create the admin account */
if (!defined('KZ_STATS')) { http_response_code(404); exit; }
const KZ_SETUP_KEY = 'change-me';
