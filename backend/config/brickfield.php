<?php

return [
    'setup_code' => env('SETUP_CODE'),
    'session_days' => 30,

    // SMS through sms.net.bd. Without a key, reminders can still be sent from a phone.
    'sms_url' => env('SMS_URL', 'https://api.sms.net.bd/sendsms'),
    'sms_key' => env('SMS_API_KEY'),
    'sms_template' => 'প্রিয় {name}, {company}-এ আপনার বাকি {due} টাকা। অনুগ্রহ করে পরিশোধ করুন। ধন্যবাদ।',

    // Texts to customers after a record is saved. The CEO can change them in Settings.
    'sms_texts' => [
        'receipt' => 'প্রিয় {name}, আপনার {amount} টাকা জমা হয়েছে ({date})। বাকি আছে {due} টাকা। {company}',
        'advance' => 'প্রিয় {name}, আপনার অগ্রিম {amount} টাকা জমা হয়েছে ({date}), রসিদ {no}। {company}',
        'delivery' => 'প্রিয় {name}, চালান {no} থেকে {qty} টি ইট ডেলিভারি হয়েছে ({date})। বাকি আছে {left} টি। {company}',
    ],

    // Messages about loans, ready to send from the loans page
    'loan_texts' => [
        'theyOwe' => 'প্রিয় {name}, আপনার কাছে আমাদের পাওনা {amount} টাকা ({date})। {company}',
        'weOwe' => 'প্রিয় {name}, আপনার কাছ থেকে নেওয়া ধারের বাকি আছে {amount} টাকা ({date})। {company}',
        'gave' => 'প্রিয় {name}, আপনাকে {amount} টাকা ধার দেওয়া হলো। {company}',
        'took' => 'প্রিয় {name}, আপনার কাছ থেকে {amount} টাকা ধার নেওয়া হলো। {company}',
        'back' => 'প্রিয় {name}, আপনার কাছ থেকে {amount} টাকা ফেরত পেয়েছি। ধন্যবাদ। {company}',
        'repaid' => 'প্রিয় {name}, আপনাকে {amount} টাকা ধার শোধ করা হলো। ধন্যবাদ। {company}',
    ],

    // The free forecast of MET Norway. Its terms ask every app to say who it is
    'weather_url' => env('WEATHER_URL', 'https://api.met.no/weatherapi/locationforecast/2.0/complete'),
    'weather_agent' => 'BhataHishab/1.0 https://bhata-hishab.vercel.app github.com/Alph139-a-oVerFl0oW/BhataHisab_Brick-Field-Management-Software',

    // Protects the address that updates the database after a deploy
    'deploy_key' => env('DEPLOY_KEY'),

    // Shown at /api/status, to see which version the hosting runs
    'version' => '2026-12-27.11',

    'roles' => ['ceo', 'manager', 'accountant', 'employee'],

    // Pages the CEO can give to each person, and the usual ones for each role
    'access' => ['cash', 'sales', 'deliveries', 'dues', 'production', 'rounds', 'materials', 'purchases', 'labour', 'people', 'loans', 'advances', 'profit', 'areas', 'reports', 'activity', 'goods', 'documents', 'tasks', 'vehicles', 'payroll'],
    'access_of' => [
        'manager' => ['cash', 'sales', 'deliveries', 'dues', 'production', 'rounds', 'materials', 'purchases', 'labour', 'people', 'loans', 'areas', 'reports', 'activity', 'goods', 'documents', 'tasks', 'vehicles'],
        'accountant' => ['cash', 'sales', 'deliveries', 'dues', 'production', 'rounds', 'materials', 'purchases', 'labour', 'people', 'loans', 'advances', 'profit', 'areas', 'reports', 'activity', 'goods', 'documents', 'tasks', 'vehicles', 'payroll'],
        'employee' => ['deliveries', 'production', 'rounds', 'materials', 'labour', 'tasks'],
    ],

    // name, unit, purchase category
    'materials' => [
        ['Coal', 'ton', 'coal'], ['Mud', 'trip', 'mud'], ['Sand', 'trip', 'sand'],
        ['Firewood', 'mon', 'firewood'], ['Diesel', 'ltr', 'fuel'], ['Polythene', 'roll', 'polythene'],
    ],

    'party_types' => [
        'majee' => 'Majee', 'load' => 'Load sardar', 'unload' => 'Unload sardar', 'fire' => 'Fire mistree', 'mud' => 'Mud supplier',
        'supplier' => 'Coal & goods supplier', 'land' => 'Land owner', 'staff' => 'Staff', 'labour' => 'Labour & mistree', 'customer' => 'Customer',
        'owner' => 'Owner / partner', 'lender' => 'Lender', 'other' => 'Other',
    ],
    'pay_types' => ['advance', 'khoraki', 'bill', 'salary'],
    'stages' => [
        'made' => 'Raw bricks made', 'raw_damaged' => 'Raw bricks ruined (rain etc.)', 'loaded' => 'Loaded into kiln',
        'burned' => 'Burning complete', 'unloaded' => 'Unloaded from kiln', 'ready_damaged' => 'Finished bricks broken',
    ],
    'brick_types' => ['No. 1', 'No. 2', 'No. 3', 'Picket', 'Adla'],

    // Money that moves in and out but is not a cost
    'non_cost' => ['loan_out', 'loan_given'],

    // id, name, kind, usual type of person
    'categories' => [
        ['owner', 'Owner money', 'in', 'owner'],
        ['sale', 'Brick sale', 'in', 'customer'],
        ['other_sale', 'Scrap & other sale', 'in', null],
        ['tractor_income', 'Tractor rent received', 'in', null],
        ['loan_in', 'Loan taken', 'in', 'lender'],
        ['loan_back', 'Loan given, returned', 'in', 'lender'],
        ['other_in', 'Other receipt', 'in', null],
        ['adjust_in', 'Cash difference (extra)', 'in', null],
        ['majee', 'Majee & mill', 'out', 'majee'],
        ['load', 'Loading', 'out', 'load'],
        ['unload', 'Unloading', 'out', 'unload'],
        ['fire', 'Fire mistree', 'out', 'fire'],
        ['mud', 'Mud', 'out', 'mud'],
        ['coal', 'Coal', 'out', 'supplier'],
        ['firewood', 'Firewood (lakree)', 'out', 'supplier'],
        ['labour', 'Daily labour', 'out', 'labour'],
        ['mistree', 'Mistree & trades', 'out', 'labour'],
        ['salary', 'Staff salary', 'out', 'staff'],
        ['land', 'Land rent (khazna)', 'out', 'land'],
        ['veku', 'Veku (excavator)', 'out', 'supplier'],
        ['tractor', 'Tractor', 'out', 'supplier'],
        ['fuel', 'Diesel, oil & gas', 'out', 'supplier'],
        ['field', 'Pot & field work', 'out', 'supplier'],
        ['sand', 'Sand (balu)', 'out', 'supplier'],
        ['polythene', 'Polythene & covers', 'out', 'supplier'],
        ['materials', 'Timber, bamboo, tin & tools', 'out', 'supplier'],
        ['machine', 'Machine repair & parts', 'out', 'supplier'],
        ['electric', 'Electricity', 'out', 'supplier'],
        ['govt', 'Licence, tax & offices', 'out', null],
        ['police', 'Thana & police', 'out', null],
        ['transport', 'Transport & jatayat', 'out', null],
        ['bazar', 'Bazar, food & nasta', 'out', null],
        ['office', 'Office & household', 'out', null],
        ['medicine', 'Medicine', 'out', null],
        ['bkash', 'Bkash charge', 'out', null],
        ['gift', 'Milad, gifts & boksis', 'out', null],
        ['loan_out', 'Loan repaid', 'out', 'lender'],
        ['loan_given', 'Loan given', 'out', 'lender'],
        ['other_out', 'Not sorted yet', 'out', 'other'],
        ['adjust_out', 'Cash difference (short)', 'out', null],
    ],
];
