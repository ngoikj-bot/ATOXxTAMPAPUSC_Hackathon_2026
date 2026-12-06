test_cases = [
    {
        "id": "T001",
        "message": "Hi boss, nak 2 bungkus sambal bilis and 3 kacang. COD can ah? Send to PJ SS2.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2},
                {"name": "kacang", "quantity": 3}
            ],
            "payment_method": "COD",
            "delivery_address": "PJ SS2",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T002",
        "message": "Hi, how much is your sambal bilis? Do you have stock ah?",
        "expected": {
            "is_order": False,
            "products": [],
            "payment_method": "Unknown",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Not an Order"
        }
    },
    {
        "id": "T003",
        "message": "Boss, saya nak beli kacang.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "kacang", "quantity": None}
            ],
            "payment_method": "Unknown",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": ["quantity"],
            "order_status": "Incomplete"
        }
    },
    {
        "id": "T004",
        "message": "老板，我要买 2 包 sambal bilis 和 3 包 kacang。可以 COD，送去 Cheras。",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2},
                {"name": "kacang", "quantity": 3}
            ],
            "payment_method": "COD",
            "delivery_address": "Cheras",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T005",
        "message": "Hi boss, PM tepi ya. Nak tanya harga sambal bilis.",
        "expected": {
            "is_order": False,
            "products": [],
            "payment_method": "Unknown",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Not an Order"
        }
    }    ,
    {
        "id": "T006",
        "message": "Saya nak order 2 balang sambal bilis. Bayar online transfer, hantar ke Shah Alam.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "Online Transfer",
            "delivery_address": "Shah Alam",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T007",
        "message": "Can I get 1 kacang and 2 sambal bilis? COD, deliver to Setapak.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "kacang", "quantity": 1},
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "COD",
            "delivery_address": "Setapak",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T008",
        "message": "Hi boss, sambal bilis ada stock lagi tak?",
        "expected": {
            "is_order": False,
            "products": [],
            "payment_method": "Unknown",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Not an Order"
        }
    },
    {
        "id": "T009",
        "message": "老板，我要买 3 包 kacang，送去 Kepong，COD。",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "kacang", "quantity": 3}
            ],
            "payment_method": "COD",
            "delivery_address": "Kepong",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T010",
        "message": "Saya berminat dengan sambal bilis. Berapa harga satu?",
        "expected": {
            "is_order": False,
            "products": [],
            "payment_method": "Unknown",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Not an Order"
        }
    }    ,
    {
        "id": "T011",
        "message": "Boss, nak 2 sambal bilis. Pay guna e-wallet. Send to Ampang.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "E-wallet",
            "delivery_address": "Ampang",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T012",
        "message": "Boss, saya nak 2 sambal bilis dan 1 kacang. Hantar ke Puchong.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2},
                {"name": "kacang", "quantity": 1}
            ],
            "payment_method": "Unknown",
            "delivery_address": "Puchong",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T013",
        "message": "Hi boss, nak order sambal bilis. COD boleh?",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": None}
            ],
            "payment_method": "COD",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": ["quantity"],
            "order_status": "Incomplete"
        }
    },
    {
        "id": "T014",
        "message": "Hi boss, kalau beli 5 sambal bilis ada discount tak?",
        "expected": {
            "is_order": False,
            "products": [],
            "payment_method": "Unknown",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Not an Order"
        }
    },
    {
        "id": "T015",
        "message": "Boss, esok hantar 3 kacang ke Kajang. Bayar cash.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "kacang", "quantity": 3}
            ],
            "payment_method": "COD",
            "delivery_address": "Kajang",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    }    ,
    {
        "id": "T016",
        "message": "Boss nak 2 bungkus sambal bilis n 1 kacang. COD ya, hantar PJ.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2},
                {"name": "kacang", "quantity": 1}
            ],
            "payment_method": "COD",
            "delivery_address": "PJ",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T017",
        "message": "Hi boss, can I order 2 sambal bilis? Also, how much is delivery to Melaka?",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "Unknown",
            "delivery_address": "Melaka",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T018",
        "message": "Boss, nak beli 2 sambal bilis. Bayar nanti.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "Unknown",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T019",
        "message": "老板，我要 2 包 sambal bilis，明天送去 PJ，可以吗？",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "Unknown",
            "delivery_address": "PJ",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T020",
        "message": "Boss, nk order 3 kacang. COD. Htr ke Cheras.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "kacang", "quantity": 3}
            ],
            "payment_method": "COD",
            "delivery_address": "Cheras",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T021",
        "message": "Hi boss, interested nak beli sambal bilis. Can share price first?",
        "expected": {
            "is_order": False,
            "products": [],
            "payment_method": "Unknown",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Not an Order"
        }
    },
    {
        "id": "T022",
        "message": "Saya nak 2 sambal bilis, 3 kacang and 1 lagi sambal bilis. COD ke Bangi.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 3},
                {"name": "kacang", "quantity": 3}
            ],
            "payment_method": "COD",
            "delivery_address": "Bangi",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T023",
        "message": "Boss, boleh reserve 5 kacang dulu? Saya confirm payment later.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "kacang", "quantity": 5}
            ],
            "payment_method": "Unknown",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T024",
        "message": "Hi boss, saya nak beli 2 sambal bilis. Tapi delivery charge berapa kalau ke Ipoh?",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "Unknown",
            "delivery_address": "Ipoh",
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "T025",
        "message": "Boss, ada sambal bilis? Kalau ada stock, saya nak beli 2.",
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "Unknown",
            "delivery_address": None,
            "delivery_date": None,
            "missing_information": [],
            "order_status": "Pending Confirmation"
        }
    }    ,
    {
        "id": "C001",
        "type": "conversation",
        "description": "Product name and quantity sent separately",
        "conversation": [
            {"sender": "Customer", "message": "Hi boss, I want to order sambal bilis."},
            {"sender": "Customer", "message": "2 bungkus please."}
        ],
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "Unknown",
            "delivery_address": None,
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "C002",
        "type": "conversation",
        "description": "Change quantity and add another product",
        "conversation": [
            {"sender": "Customer", "message": "I want 2 sambal bilis."},
            {"sender": "Customer", "message": "Actually make it 3 sambal bilis."},
            {"sender": "Customer", "message": "Add 2 kacang also."}
        ],
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 3},
                {"name": "kacang", "quantity": 2}
            ],
            "payment_method": "Unknown",
            "delivery_address": None,
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "C003",
        "type": "conversation",
        "description": "Company message must not modify customer order",
        "conversation": [
            {"sender": "Customer", "message": "I want 2 sambal bilis, COD please."},
            {"sender": "Company", "message": "Boss, please pay by online transfer."},
            {"sender": "Customer", "message": "Send to Cheras."}
        ],
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "COD",
            "delivery_address": "Cheras",
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "C004",
        "type": "conversation",
        "description": "Customer cancels a product",
        "conversation": [
            {"sender": "Customer", "message": "I want 2 sambal bilis and 3 kacang."},
            {"sender": "Customer", "message": "Cancel the kacang. I don't want it anymore."}
        ],
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2}
            ],
            "payment_method": "Unknown",
            "delivery_address": None,
            "order_status": "Pending Confirmation"
        }
    },
    {
        "id": "C005",
        "type": "conversation",
        "description": "Preserve existing order information",
        "conversation": [
            {"sender": "Customer", "message": "I want 2 sambal bilis, COD to PJ."},
            {"sender": "Customer", "message": "Add 3 kacang."}
        ],
        "expected": {
            "is_order": True,
            "products": [
                {"name": "sambal bilis", "quantity": 2},
                {"name": "kacang", "quantity": 3}
            ],
            "payment_method": "COD",
            "delivery_address": "PJ",
            "order_status": "Pending Confirmation"
        }
    }
]
