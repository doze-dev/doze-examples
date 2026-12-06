-- Demo data for the shop window. Safe to run again: existing rows are kept.

INSERT INTO categories (slug, name, position) VALUES
    ('fruit-veg', 'Fruit & veg', 1),
    ('bakery',    'Bakery',      2),
    ('dairy',     'Dairy & eggs', 3),
    ('pantry',    'Pantry',      4),
    ('drinks',    'Drinks',      5)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (sku, name, description, category, unit, price_pence, stock) VALUES
    ('FV-BAN-6',  'Fairtrade bananas',        'Six ripe bananas from the Windward Islands.',               'fruit-veg', '6 pack',  95,  120),
    ('FV-APL-4',  'Braeburn apples',          'Crisp, sweet-sharp British apples.',                        'fruit-veg', '4 pack',  160, 80),
    ('FV-AVO-2',  'Ripe & ready avocados',    'Two Hass avocados, ready to eat tonight.',                  'fruit-veg', '2 pack',  199, 60),
    ('FV-TOM-V',  'Vine cherry tomatoes',     'Sweet cherry tomatoes on the vine.',                        'fruit-veg', '250g',    185, 70),
    ('FV-SPN-B',  'Baby spinach',             'Washed and ready to eat spinach leaves.',                   'fruit-veg', '200g',    150, 50),
    ('FV-POT-2K', 'Maris Piper potatoes',     'Fluffy all-rounders, best for roasting and mash.',          'fruit-veg', '2kg',     175, 90),
    ('FV-CAR-1K', 'Carrots',                  'Loose British carrots, unwashed.',                          'fruit-veg', '1kg',     70,  100),
    ('FV-LEM-4',  'Unwaxed lemons',           'Four unwaxed lemons for zest and juice.',                   'fruit-veg', '4 pack',  130, 75),
    ('BK-SOU-1',  'Sourdough loaf',           'Slow-fermented white sourdough, baked this morning.',       'bakery',    '800g',    325, 30),
    ('BK-CRO-4',  'All-butter croissants',    'Four flaky croissants made with French butter.',            'bakery',    '4 pack',  250, 40),
    ('BK-BAG-5',  'Plain bagels',             'Five boiled-then-baked New York style bagels.',             'bakery',    '5 pack',  140, 45),
    ('BK-WHL-1',  'Wholemeal sandwich loaf',  'Soft wholemeal bread, sliced medium.',                      'bakery',    '800g',    145, 50),
    ('BK-CIN-2',  'Cinnamon buns',            'Two Swedish-style cardamom and cinnamon buns.',             'bakery',    '2 pack',  275, 25),
    ('DY-MLK-2',  'Semi-skimmed milk',        'British semi-skimmed milk.',                                'dairy',     '2 pints', 125, 150),
    ('DY-EGG-6',  'Free-range eggs',          'Six large free-range eggs.',                                'dairy',     '6 pack',  210, 100),
    ('DY-BUT-1',  'Salted butter',            'Creamy salted butter from grass-fed cows.',                 'dairy',     '250g',    225, 80),
    ('DY-CHD-1',  'Mature cheddar',           'Strong and crumbly mature cheddar cheese.',                 'dairy',     '400g',    350, 60),
    ('DY-YOG-1',  'Greek-style yoghurt',      'Thick, creamy natural yoghurt.',                            'dairy',     '500g',    165, 70),
    ('DY-OAT-1',  'Oat drink barista',        'Oat milk that froths for coffee.',                          'dairy',     '1 litre', 200, 90),
    ('PN-PAS-1',  'Spaghetti',                'Bronze-cut durum wheat spaghetti from Italy.',              'pantry',    '500g',    110, 120),
    ('PN-TOM-4',  'Chopped tomatoes',         'Four tins of Italian chopped tomatoes.',                    'pantry',    '4x400g',  240, 100),
    ('PN-RIC-1',  'Basmati rice',             'Aged long-grain basmati rice.',                             'pantry',    '1kg',     265, 80),
    ('PN-OIL-1',  'Extra virgin olive oil',   'Cold-pressed olive oil for dressings and dipping.',         'pantry',    '500ml',   575, 40),
    ('PN-OAT-1',  'Porridge oats',            'Scottish rolled oats.',                                     'pantry',    '1kg',     150, 90),
    ('PN-PNB-1',  'Crunchy peanut butter',    'Roasted peanuts and a pinch of salt, nothing else.',        'pantry',    '340g',    225, 60),
    ('PN-HNY-1',  'Wildflower honey',         'Runny honey from British hives.',                           'pantry',    '340g',    399, 35),
    ('DR-COF-1',  'Ground coffee',            'Medium roast ground coffee, chocolate and hazelnut notes.', 'drinks',    '227g',    450, 50),
    ('DR-TEA-80', 'English breakfast tea',    'Eighty strong black tea bags.',                             'drinks',    '80 bags', 325, 60),
    ('DR-OJ-1',   'Orange juice with bits',   'Freshly squeezed, not from concentrate.',                   'drinks',    '1 litre', 230, 45),
    ('DR-SPK-6',  'Sparkling water',          'Six bottles of lightly sparkling spring water.',            'drinks',    '6x500ml', 300, 70),
    ('DR-KOM-1',  'Ginger kombucha',          'Raw, unpasteurised kombucha with fresh ginger.',            'drinks',    '330ml',   199, 40)
ON CONFLICT (sku) DO NOTHING;
