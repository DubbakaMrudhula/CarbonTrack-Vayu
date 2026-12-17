-- V8__extend_shopping_and_food_types.sql
-- Extend emission factors with additional shopping types, food items and dietary categories.
-- Existing V1 to V7 rows, codes and activity logs remain unchanged.

-- 1. Safe data fix: Map any historical or unrecognized diet_type values to NO_PREFERENCE
UPDATE user_preferences
SET diet_type = 'NO_PREFERENCE'
WHERE diet_type NOT IN ('VEGETARIAN', 'VEGAN', 'EGGETARIAN', 'JAIN', 'PESCATARIAN', 'NON_VEGETARIAN', 'NO_PREFERENCE');

-- 2. Insert new SHOPPING types (each type has one INR row and one USD row, category SHOPPING)

-- Clothing and accessories
-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 316990 Other Leather and Allied Product Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_ACCESSORIES_BAGS', 'Accessories and bags (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 316990 Other Leather and Allied Product Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Clothing and accessories', 10);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 316990 Other Leather and Allied Product Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_ACCESSORIES_BAGS', 'Accessories and bags (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 316990 Other Leather and Allied Product Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Clothing and accessories', 11);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 339910 Jewelry and Silverware Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_JEWELLERY_WATCHES', 'Jewellery and watches (INR)', 'INR', 0.000000, 2000000.0000, 'TODO: EPA USEEIO NAICS 339910 Jewelry and Silverware Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Clothing and accessories', 12);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 339910 Jewelry and Silverware Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_JEWELLERY_WATCHES', 'Jewellery and watches (USD)', 'USD', 0.000000, 100000.0000, 'TODO: EPA USEEIO NAICS 339910 Jewelry and Silverware Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Clothing and accessories', 13);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 314120 Curtain and Linen Mills) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_HOME_TEXTILES', 'Home textiles and linens (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 314120 Curtain and Linen Mills (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Clothing and accessories', 14);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 314120 Curtain and Linen Mills, USD)
INSE




























































































































RT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_HOME_TEXTILES', 'Home textiles and linens (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 314120 Curtain and Linen Mills (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Clothing and accessories', 15);

-- Electronics
-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 334220 Radio and Television Broadcasting and Wireless Communications Equipment Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_MOBILE_PHONES', 'Mobile phones and tablets (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 334220 Wireless Communications Equipment Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Electronics', 20);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 334220 Wireless Communications Equipment Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_MOBILE_PHONES', 'Mobile phones and tablets (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 334220 Wireless Communications Equipment Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Electronics', 21);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 334111 Electronic Computer Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_COMPUTERS_LAPTOPS', 'Computers and laptops (INR)', 'INR', 0.000000, 2000000.0000, 'TODO: EPA USEEIO NAICS 334111 Electronic Computer Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Electronics', 22);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 334111 Electronic Computer Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_COMPUTERS_LAPTOPS', 'Computers and laptops (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 334111 Electronic Computer Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Electronics', 23);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 334310 Audio and Video Equipment Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_TV_AUDIO', 'Television and audio equipment (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 334310 Audio and Video Equipment Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Electronics', 24);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 334310 Audio and Video Equipment Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_TV_AUDIO', 'Television and audio equipment (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 334310 Audio and Video Equipment Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Electronics', 25);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 335210 Small Electrical Appliance Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_SMALL_APPLIANCES', 'Small domestic appliances (INR)', 'INR', 0.000000, 500000.0000, 'TODO: EPA USEEIO NAICS 335210 Small Electrical Appliance Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Electronics', 26);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 335210 Small Electrical Appliance Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_SMALL_APPLIANCES', 'Small domestic appliances (USD)', 'USD', 0.000000, 25000.0000, 'TODO: EPA USEEIO NAICS 335210 Small Electrical Appliance Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Electronics', 27);

-- Home and garden
-- TODO: fill from weighted building materials basket (NAICS 327320 Concrete and NAICS 321113 Sawmills) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_BUILDING_MATERIALS', 'Building and construction materials (INR)', 'INR', 0.000000, 2000000.0000, 'TODO: Weighted construction materials basket (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Home and garden', 30);

-- TODO: fill from weighted building materials basket (NAICS 327320 Concrete and NAICS 321113 Sawmills, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_BUILDING_MATERIALS', 'Building and construction materials (USD)', 'USD', 0.000000, 100000.0000, 'TODO: Weighted construction materials basket (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Home and garden', 31);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 325510 Paint and Coating Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_PAINT_HARDWARE', 'Paint and hardware tools (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 325510 Paint and Coating Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Home and garden', 32);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 325510 Paint and Coating Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_PAINT_HARDWARE', 'Paint and hardware tools (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 325510 Paint and Coating Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Home and garden', 33);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 111421 Nursery and Tree Production) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_GARDEN_PLANTS', 'Garden supplies and plants (INR)', 'INR', 0.000000, 500000.0000, 'TODO: EPA USEEIO NAICS 111421 Nursery and Tree Production (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Home and garden', 34);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 111421 Nursery and Tree Production, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_GARDEN_PLANTS', 'Garden supplies and plants (USD)', 'USD', 0.000000, 25000.0000, 'TODO: EPA USEEIO NAICS 111421 Nursery and Tree Production (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Home and garden', 35);

-- Vehicles
-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 336300 Motor Vehicle Parts Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_VEHICLE_PARTS', 'Vehicle spare parts and accessories (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 336300 Motor Vehicle Parts Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Vehicles', 40);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 336300 Motor Vehicle Parts Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_VEHICLE_PARTS', 'Vehicle spare parts and accessories (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 336300 Motor Vehicle Parts Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Vehicles', 41);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 336111 Automobile Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_VEHICLES', 'Motor vehicles purchase (INR)', 'INR', 0.000000, 10000000.0000, 'TODO: EPA USEEIO NAICS 336111 Automobile Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Vehicles', 42);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 336111 Automobile Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_VEHICLES', 'Motor vehicles purchase (USD)', 'USD', 0.000000, 250000.0000, 'TODO: EPA USEEIO NAICS 336111 Automobile Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Vehicles', 43);

-- Health and baby
-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 325412 Pharmaceutical Preparation Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_MEDICINES', 'Pharmaceuticals and medicines (INR)', 'INR', 0.000000, 500000.0000, 'TODO: EPA USEEIO NAICS 325412 Pharmaceutical Preparation Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Health and baby', 50);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 325412 Pharmaceutical Preparation Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_MEDICINES', 'Pharmaceuticals and medicines (USD)', 'USD', 0.000000, 25000.0000, 'TODO: EPA USEEIO NAICS 325412 Pharmaceutical Preparation Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Health and baby', 51);

-- TODO: fill from multi-sector baby products composite basket (NAICS 311999 and 325620) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_BABY_PRODUCTS', 'Baby care and gear products (INR)', 'INR', 0.000000, 500000.0000, 'TODO: Multi-sector baby products composite basket (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Health and baby', 52);

-- TODO: fill from multi-sector baby products composite basket (NAICS 311999 and 325620, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_BABY_PRODUCTS', 'Baby care and gear products (USD)', 'USD', 0.000000, 25000.0000, 'TODO: Multi-sector baby products composite basket (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Health and baby', 53);

-- Household consumables
-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 325611 Soap and Other Detergent Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_CLEANING_SUPPLIES', 'Cleaning and laundry supplies (INR)', 'INR', 0.000000, 500000.0000, 'TODO: EPA USEEIO NAICS 325611 Soap and Detergent Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Household consumables', 60);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 325611 Soap and Other Detergent Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_CLEANING_SUPPLIES', 'Cleaning and laundry supplies (USD)', 'USD', 0.000000, 25000.0000, 'TODO: EPA USEEIO NAICS 325611 Soap and Detergent Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Household consumables', 61);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 322291 Sanitary Paper Product Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_PAPER_PRODUCTS', 'Paper goods and packaging (INR)', 'INR', 0.000000, 500000.0000, 'TODO: EPA USEEIO NAICS 322291 Sanitary Paper Product Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Household consumables', 62);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 322291 Sanitary Paper Product Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_PAPER_PRODUCTS', 'Paper goods and packaging (USD)', 'USD', 0.000000, 25000.0000, 'TODO: EPA USEEIO NAICS 322291 Sanitary Paper Product Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Household consumables', 63);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 311119 Other Animal Food Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_PET_SUPPLIES', 'Pet food and supplies (INR)', 'INR', 0.000000, 500000.0000, 'TODO: EPA USEEIO NAICS 311119 Other Animal Food Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Household consumables', 64);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 311119 Other Animal Food Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_PET_SUPPLIES', 'Pet food and supplies (USD)', 'USD', 0.000000, 25000.0000, 'TODO: EPA USEEIO NAICS 311119 Other Animal Food Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Household consumables', 65);

-- Services and leisure
-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 711100 Performing Arts and 713000 Amusement) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_ENTERTAINMENT', 'Entertainment and recreation services (INR)', 'INR', 0.000000, 500000.0000, 'TODO: EPA USEEIO NAICS 711100 Performing Arts and 713000 Amusement (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Services and leisure', 70);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 711100 Performing Arts and 713000 Amusement, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_ENTERTAINMENT', 'Entertainment and recreation services (USD)', 'USD', 0.000000, 25000.0000, 'TODO: EPA USEEIO NAICS 711100 Performing Arts and 713000 Amusement (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Services and leisure', 71);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 721110 Hotels and Motels) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_HOTEL_STAY', 'Hotel and accommodation services (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 721110 Hotels and Motels (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Services and leisure', 72);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 721110 Hotels and Motels, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_HOTEL_STAY', 'Hotel and accommodation services (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 721110 Hotels and Motels (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Services and leisure', 73);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 517311 and 517312 Telecommunications) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_MOBILE_INTERNET', 'Telecommunications and internet services (INR)', 'INR', 0.000000, 500000.0000, 'TODO: EPA USEEIO NAICS 517311 and 517312 Telecommunications (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Services and leisure', 74);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 517311 and 517312 Telecommunications, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_MOBILE_INTERNET', 'Telecommunications and internet services (USD)', 'USD', 0.000000, 25000.0000, 'TODO: EPA USEEIO NAICS 517311 and 517312 Telecommunications (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Services and leisure', 75);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 611110 and 611310 Educational Services) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_EDUCATION', 'Education and tuition services (INR)', 'INR', 0.000000, 2000000.0000, 'TODO: EPA USEEIO NAICS 611110 and 611310 Educational Services (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Services and leisure', 76);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 611110 and 611310 Educational Services, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_EDUCATION', 'Education and tuition services (USD)', 'USD', 0.000000, 100000.0000, 'TODO: EPA USEEIO NAICS 611110 and 611310 Educational Services (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Services and leisure', 77);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 811111 Automotive and 811210 Electronic Repair) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_REPAIR_SERVICES', 'Maintenance and repair services (INR)', 'INR', 0.000000, 500000.0000, 'TODO: EPA USEEIO NAICS 811111 Automotive and 811210 Electronic Repair (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Services and leisure', 78);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 811111 Automotive and 811210 Electronic Repair, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_REPAIR_SERVICES', 'Maintenance and repair services (USD)', 'USD', 0.000000, 25000.0000, 'TODO: EPA USEEIO NAICS 811111 Automotive and 811210 Electronic Repair (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Services and leisure', 79);

-- Second-hand
-- TODO: needs an operator decision on methodology
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_SECOND_HAND', 'Second-hand and used goods (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: Needs an operator decision on methodology (second-hand goods INR)', 'Pending', 'https://www.epa.gov', false, false, 'Second-hand', 80);

-- TODO: needs an operator decision on methodology
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_SECOND_HAND', 'Second-hand and used goods (USD)', 'USD', 0.000000, 50000.0000, 'TODO: Needs an operator decision on methodology (second-hand goods USD)', 'Pending', 'https://www.epa.gov', false, false, 'Second-hand', 81);


-- 3. Insert new FOOD modes (lifecycle dataset items explicitly labelled as not IPCC or EPA)

-- Indian breakfast and snacks (serving)
-- TODO: fill from peer-reviewed LCA with portion recipe assumption (fermented rice and black gram batter; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_IDLI_DOSA', 'Idli or dosa breakfast', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed Indian culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Indian breakfast and snacks', 10);

-- TODO: fill from peer-reviewed LCA with portion recipe assumption (whole wheat flatbread with oil or ghee; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_PARATHA', 'Paratha breakfast or meal', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed Indian culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Indian breakfast and snacks', 11);

-- TODO: fill from peer-reviewed LCA with portion recipe assumption (semolina or flattened rice with tempering; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_UPMA_POHA', 'Upma or poha breakfast', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed Indian culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Indian breakfast and snacks', 12);

-- TODO: fill from peer-reviewed LCA with portion recipe assumption (fried pastry with spiced potato filling; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_SAMOSA_SNACK', 'Samosa or savoury snack', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed Indian culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Indian breakfast and snacks', 13);

-- Rice dishes (serving)
-- TODO: fill from peer-reviewed LCA with portion recipe assumption (rice, vegetables and spices; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_BIRYANI_VEG', 'Vegetarian biryani', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Rice dishes', 20);

-- TODO: fill from peer-reviewed LCA with portion recipe assumption (rice, chicken and spices; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_BIRYANI_CHICKEN', 'Chicken biryani', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Rice dishes', 21);

-- TODO: fill from peer-reviewed LCA with portion recipe assumption (rice, mutton and spices; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_BIRYANI_MUTTON', 'Mutton biryani', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Rice dishes', 22);

-- More meal types (serving)
-- TODO: fill from peer-reviewed LCA with Jain dietary restriction portion assumption; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_JAIN', 'Jain vegetarian meal', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More meal types', 30);

-- TODO: fill from peer-reviewed LCA with pescatarian meal portion assumption; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_PESCATARIAN', 'Pescatarian meal', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More meal types', 31);

-- TODO: fill from peer-reviewed LCA with pork meal portion assumption; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_PORK', 'Pork meal', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More meal types', 32);

-- TODO: fill from peer-reviewed LCA with seafood or prawns meal portion assumption; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_SEAFOOD_PRAWNS', 'Seafood or prawns meal', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More meal types', 33);

-- TODO: fill from peer-reviewed LCA with vegetarian sandwich or burger recipe assumption; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_SANDWICH_BURGER_VEG', 'Vegetarian sandwich or burger', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More meal types', 34);

-- TODO: fill from peer-reviewed LCA with noodles or pasta meal recipe assumption; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_NOODLES_PASTA', 'Noodles or pasta meal', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More meal types', 35);

-- TODO: fill from peer-reviewed LCA with standard pizza slice cheese and dough recipe assumption; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_PIZZA_SLICE', 'Pizza slice', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed culinary LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More meal types', 36);

-- Restaurant and takeaway (serving)
-- TODO: fill from peer-reviewed LCA with restaurant overhead and vegetarian multi-course meal assumption; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_RESTAURANT_VEG', 'Restaurant dining (vegetarian)', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed food service LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Restaurant and takeaway', 40);

-- TODO: fill from peer-reviewed LCA with restaurant overhead and non-vegetarian multi-course meal assumption; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_RESTAURANT_NON_VEG', 'Restaurant dining (non-vegetarian)', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed food service LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Restaurant and takeaway', 41);

-- TODO: fill from peer-reviewed LCA with fast food composite meal portion assumption; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_FAST_FOOD', 'Fast food combo meal', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed fast food LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Restaurant and takeaway', 42);

-- Meat, fish and eggs by weight (kg)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'CHICKEN_KG', 'Chicken (raw meat)', 'kg', 9.870000, 50.0000, 'Poore and Nemecek 2018, Science (Table S1: Poultry Meat global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'Meat, fish and eggs by weight', 50);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MUTTON_KG', 'Mutton or lamb (raw meat)', 'kg', 39.720000, 50.0000, 'Poore and Nemecek 2018, Science (Table S1: Lamb and Mutton global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'Meat, fish and eggs by weight', 51);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'BEEF_KG', 'Beef (raw meat)', 'kg', 99.480000, 50.0000, 'Poore and Nemecek 2018, Science (Table S1: Bovine Meat beef herd global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'Meat, fish and eggs by weight', 52);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'PORK_KG', 'Pork (raw meat)', 'kg', 12.310000, 50.0000, 'Poore and Nemecek 2018, Science (Table S1: Pig Meat global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'Meat, fish and eggs by weight', 53);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'FISH_KG', 'Fish (raw)', 'kg', 13.630000, 50.0000, 'Poore and Nemecek 2018, Science (Table S1: Fish farmed global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'Meat, fish and eggs by weight', 54);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'PRAWNS_KG', 'Prawns or crustaceans', 'kg', 26.870000, 50.0000, 'Poore and Nemecek 2018, Science (Table S1: Crustaceans farmed global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'Meat, fish and eggs by weight', 55);

-- Plant proteins (kg)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'TOFU', 'Tofu', 'kg', 3.160000, 50.0000, 'Poore and Nemecek 2018, Science (Table S1: Tofu global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'Plant proteins', 60);

-- TODO: fill from peer-reviewed LCA (textured soy protein extrusion yield; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'SOY_CHUNKS', 'Soy chunks (textured soy protein)', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed soy protein LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Plant proteins', 61);

-- More dairy (unit kg unless stated)
-- TODO: fill from peer-reviewed Indian dairy LCA (milk to butter to clarified ghee yield; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'GHEE', 'Ghee (clarified butter)', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed dairy ghee LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More dairy', 70);

-- TODO: fill from peer-reviewed dairy LCA (butter processing yield; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'BUTTER', 'Butter', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed dairy butter LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More dairy', 71);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'CHEESE', 'Cheese (dairy)', 'kg', 23.880000, 50.0000, 'Poore and Nemecek 2018, Science (Table S1: Cheese global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'More dairy', 72);

-- TODO: fill from peer-reviewed dairy LCA (packaged flavoured yoghurt; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'YOGHURT_PACKAGED', 'Packaged flavoured yoghurt', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed packaged dairy LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More dairy', 73);

-- TODO: fill from peer-reviewed dairy LCA (buttermilk / chaas co-product allocation; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'BUTTERMILK', 'Buttermilk (chaas)', 'litre', 0.000000, 50.0000, 'TODO: Peer-reviewed buttermilk LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More dairy', 74);

-- TODO: fill from peer-reviewed dairy LCA (ice cream formulation and cold chain freezing; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'ICE_CREAM', 'Dairy ice cream', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed frozen dairy LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More dairy', 75);

-- Plant-based milks (litre)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'SOY_MILK', 'Soy milk', 'litre', 0.980000, 50.0000, 'Poore and Nemecek 2018, Science (Table S1: Soymilk global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'Plant-based milks', 80);

-- TODO: fill from peer-reviewed plant milk LCA (Poore & Nemecek 2018 Nuts adjusted for almond milk dilution; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'ALMOND_MILK', 'Almond milk', 'litre', 0.000000, 50.0000, 'TODO: Peer-reviewed plant milk LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Plant-based milks', 81);

-- TODO: fill from peer-reviewed plant milk LCA (Poore & Nemecek 2018 Oatmeal adjusted for oat milk processing; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'OAT_MILK', 'Oat milk', 'litre', 0.000000, 50.0000, 'TODO: Peer-reviewed plant milk LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Plant-based milks', 82);

-- More staples and produce (kg, except EDIBLE_OIL litre)
-- TODO: fill from peer-reviewed Indian dryland grain LCA (ragi, jowar, bajra; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MILLETS', 'Millets (ragi, jowar, bajra)', 'kg', 0.000000, 100.0000, 'TODO: Peer-reviewed dryland grain LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More staples and produce', 90);

-- TODO: fill from peer-reviewed bakery LCA (flour milling and baking energy; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'BREAD', 'Bread (loaf)', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed bakery LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More staples and produce', 91);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'POTATOES', 'Potatoes', 'kg', 0.460000, 200.0000, 'Poore and Nemecek 2018, Science (Table S1: Potatoes global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'More staples and produce', 92);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'ONIONS', 'Onions', 'kg', 0.500000, 200.0000, 'Poore and Nemecek 2018, Science (Table S1: Onions and Leeks global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'More staples and produce', 93);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'TOMATOES', 'Tomatoes', 'kg', 2.090000, 100.0000, 'Poore and Nemecek 2018, Science (Table S1: Tomatoes global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'More staples and produce', 94);

-- TODO: fill from peer-reviewed LCA (Brassicas and leafy vegetables; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'LEAFY_GREENS', 'Leafy green vegetables', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed vegetable LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More staples and produce', 95);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Tree Nuts global mean; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'NUTS_DRY_FRUITS', 'Nuts and dry fruits', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed tree nuts LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More staples and produce', 96);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'SUGAR', 'Refined sugar', 'kg', 3.200000, 100.0000, 'Poore and Nemecek 2018, Science (Table S1: Cane Sugar global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'More staples and produce', 97);

-- TODO: fill from peer-reviewed traditional Indian cane processing LCA (gur / jaggery; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'JAGGERY', 'Jaggery (cane gur)', 'kg', 0.000000, 100.0000, 'TODO: Peer-reviewed cane jaggery LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More staples and produce', 98);

-- TODO: fill from peer-reviewed vegetable oil LCA (oil crop specific processing; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'EDIBLE_OIL', 'Edible cooking oil', 'litre', 0.000000, 100.0000, 'TODO: Peer-reviewed vegetable oil LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'More staples and produce', 99);

-- Drinks
-- TODO: fill from peer-reviewed beverage LCA (dry tea leaves steeped without milk; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'TEA_BLACK', 'Black tea (without milk)', 'cup', 0.000000, 50.0000, 'TODO: Peer-reviewed beverage LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Drinks', 100);

-- TODO: fill from peer-reviewed beverage LCA (roasted coffee grounds brewed without milk; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'COFFEE_BLACK', 'Black coffee (without milk)', 'cup', 0.000000, 50.0000, 'TODO: Peer-reviewed beverage LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Drinks', 101);

-- TODO: fill from peer-reviewed carbonated soft drink LCA (sugar and bottling; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'SOFT_DRINK', 'Carbonated soft drink', 'litre', 0.000000, 50.0000, 'TODO: Peer-reviewed beverage LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Drinks', 102);

-- TODO: fill from peer-reviewed beverage packaging LCA (juice pasteurization and aseptic carton; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'PACKAGED_JUICE', 'Packaged fruit juice', 'litre', 0.000000, 50.0000, 'TODO: Peer-reviewed beverage LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Drinks', 103);

-- TODO: fill from peer-reviewed bottled spring water packaging and transport LCA (PET bottle; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'BOTTLED_WATER', 'Bottled packaged water', 'litre', 0.000000, 100.0000, 'TODO: Peer-reviewed bottled water LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Drinks', 104);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'BEER', 'Beer', 'litre', 1.180000, 50.0000, 'Poore and Nemecek 2018, Science (Table S1: Beer global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'Drinks', 105);

-- TODO: fill from peer-reviewed distilled spirits distillation and glass packaging LCA; lifecycle dataset, not IPCC or EPA
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'SPIRITS', 'Distilled spirits or liquor', 'litre', 0.000000, 20.0000, 'TODO: Peer-reviewed distilled spirits LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Drinks', 106);

-- Packaged food (kg)
-- TODO: fill from peer-reviewed snack food LCA (oil frying and multi-layer plastic packaging; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'PACKAGED_SNACKS', 'Packaged chips and savory snacks', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed packaged snack LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Packaged food', 110);

-- TODO: fill from peer-reviewed bakery biscuits LCA (baking energy and fats; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'BISCUITS_BAKERY', 'Biscuits and bakery items', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed bakery biscuit LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Packaged food', 111);

-- TODO: fill from peer-reviewed confectionery LCA (sugar and cocoa formulation; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'CHOCOLATE_SWEETS', 'Chocolate and confectionery sweets', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed confectionery LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Packaged food', 112);

-- TODO: fill from peer-reviewed instant noodle processing LCA (steaming and flash frying; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'INSTANT_NOODLES', 'Instant noodles and ready meals', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed instant food LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Packaged food', 113);

-- Waste (kg)
-- TODO: needs an operator decision on methodology
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'FOOD_WASTE', 'Domestic food waste', 'kg', 0.000000, 100.0000, 'TODO: Needs an operator decision on methodology (food waste)', 'Pending', 'https://www.ipcc-nggip.iges.or.jp', false, false, 'Food waste', 120);

