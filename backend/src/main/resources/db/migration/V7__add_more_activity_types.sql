-- V7__add_more_activity_types.sql
-- Add mode grouping and ordering columns, enrich existing seeded rows without altering
-- activity_type, unit or factor_kg_co2e, and insert additional activity modes.

ALTER TABLE emission_factors
    ADD COLUMN mode_group VARCHAR(60) NOT NULL DEFAULT 'General',
    ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

-- 1. Update existing V3 rows with mode_group, sort_order and cleaner display_name
--    (activity_type, unit and factor_kg_co2e remain unchanged so existing logs stay valid)

-- TRANSPORTATION (existing)
UPDATE emission_factors
SET mode_group = 'Car (own)', sort_order = 1, display_name = 'Petrol car (medium)'
WHERE activity_type = 'CAR_PETROL' AND unit = 'km';

UPDATE emission_factors
SET mode_group = 'Car (own)', sort_order = 2, display_name = 'Diesel car (medium)'
WHERE activity_type = 'CAR_DIESEL' AND unit = 'km';

UPDATE emission_factors
SET mode_group = 'Car (own)', sort_order = 3, display_name = 'CNG car'
WHERE activity_type = 'CAR_CNG' AND unit = 'km';

UPDATE emission_factors
SET mode_group = 'Two-wheeler', sort_order = 20, display_name = 'Motorcycle or scooter (petrol)'
WHERE activity_type = 'TWO_WHEELER_PETROL' AND unit = 'km';

UPDATE emission_factors
SET mode_group = 'Three-wheeler', sort_order = 30, display_name = 'Auto-rickshaw (CNG)'
WHERE activity_type = 'AUTO_RICKSHAW_CNG' AND unit = 'km';

UPDATE emission_factors
SET mode_group = 'Bus', sort_order = 40, display_name = 'City bus'
WHERE activity_type = 'BUS_CITY' AND unit = 'passenger-km';

UPDATE emission_factors
SET mode_group = 'Rail and metro', sort_order = 50, display_name = 'Metro'
WHERE activity_type = 'METRO' AND unit = 'passenger-km';

UPDATE emission_factors
SET mode_group = 'Rail and metro', sort_order = 51, display_name = 'Local train'
WHERE activity_type = 'LOCAL_TRAIN' AND unit = 'passenger-km';

UPDATE emission_factors
SET mode_group = 'Air', sort_order = 60, display_name = 'Short-haul flight (domestic)'
WHERE activity_type = 'FLIGHT_SHORT_HAUL' AND unit = 'km';

UPDATE emission_factors
SET mode_group = 'Air', sort_order = 62, display_name = 'Long-haul flight (international, over 3,700 km)'
WHERE activity_type = 'FLIGHT_LONG_HAUL' AND unit = 'km';

-- ELECTRICITY (existing)
UPDATE emission_factors
SET mode_group = 'Grid electricity', sort_order = 1, display_name = 'Grid electricity (India average)'
WHERE activity_type = 'ELECTRICITY_GRID' AND unit = 'kWh';

UPDATE emission_factors
SET mode_group = 'Renewable', sort_order = 10, display_name = 'Solar electricity (rooftop or off-grid)'
WHERE activity_type = 'ELECTRICITY_SOLAR' AND unit = 'kWh';

-- FOOD (existing)
UPDATE emission_factors
SET mode_group = 'Meals', sort_order = 1, display_name = 'Vegan meal'
WHERE activity_type = 'MEAL_VEGAN' AND unit = 'serving';

UPDATE emission_factors
SET mode_group = 'Meals', sort_order = 2, display_name = 'Vegetarian meal'
WHERE activity_type = 'MEAL_VEGETARIAN' AND unit = 'serving';

UPDATE emission_factors
SET mode_group = 'Meals', sort_order = 3, display_name = 'Vegetarian thali'
WHERE activity_type = 'MEAL_VEG_THALI' AND unit = 'serving';

UPDATE emission_factors
SET mode_group = 'Meals', sort_order = 4, display_name = 'Non-vegetarian thali'
WHERE activity_type = 'MEAL_NON_VEG_THALI' AND unit = 'serving';

UPDATE emission_factors
SET mode_group = 'Meals', sort_order = 5, display_name = 'Chicken meal'
WHERE activity_type = 'MEAL_NON_VEG_CHICKEN' AND unit = 'serving';

UPDATE emission_factors
SET mode_group = 'Meals', sort_order = 6, display_name = 'Beef meal'
WHERE activity_type = 'MEAL_BEEF' AND unit = 'serving';

-- SHOPPING (existing)
UPDATE emission_factors
SET mode_group = 'Clothing and footwear', sort_order = 1, display_name = 'Clothing (INR)'
WHERE activity_type = 'SHOPPING_CLOTHING' AND unit = 'INR';

UPDATE emission_factors
SET mode_group = 'Clothing and footwear', sort_order = 2, display_name = 'Clothing (USD)'
WHERE activity_type = 'SHOPPING_CLOTHING' AND unit = 'USD';

UPDATE emission_factors
SET mode_group = 'Electronics and appliances', sort_order = 10, display_name = 'Electronics (INR)'
WHERE activity_type = 'SHOPPING_ELECTRONICS' AND unit = 'INR';

UPDATE emission_factors
SET mode_group = 'Electronics and appliances', sort_order = 11, display_name = 'Electronics (USD)'
WHERE activity_type = 'SHOPPING_ELECTRONICS' AND unit = 'USD';

-- 2. Insert new TRANSPORTATION modes

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'CAR_HYBRID', 'Hybrid car (medium)', 'km', 0.117240, 5000.0000, 'UK DESNZ GHG Conversion Factors for Company Reporting (Passenger vehicles, medium hybrid)', '2023', 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2023', true, true, 'Car (own)', 4);

-- TODO: fill from CEA CO2 Baseline Database Version 19.0 grid factor multiplied by ARAI or WLTP EV energy consumption (kWh per km)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'CAR_ELECTRIC', 'Electric car', 'km', 0.000000, 5000.0000, 'TODO: CEA grid factor x ARAI/WLTP EV kWh per km', 'Pending', 'https://cea.nic.in/cdm-co2-baseline-database/', false, false, 'Car (own)', 5);

-- TODO: fill from UK DESNZ GHG Conversion Factors 2023 Business travel: land (Regular taxi) or ARAI fuel-specific taxi emission factors
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'CAB_PETROL', 'Petrol cab or taxi', 'km', 0.000000, 2000.0000, 'TODO: UK DESNZ Taxi / ARAI petrol passenger car table', 'Pending', 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2023', false, false, 'Cab or taxi', 10);

-- TODO: fill from UK DESNZ GHG Conversion Factors 2023 Business travel: land (Regular taxi) or ARAI diesel taxi emission factors
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'CAB_DIESEL', 'Diesel cab or taxi', 'km', 0.000000, 2000.0000, 'TODO: UK DESNZ Taxi / ARAI diesel passenger car table', 'Pending', 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2023', false, false, 'Cab or taxi', 11);

-- TODO: fill from ARAI Passenger Car Emission Factors / MoEFCC GHG Inventory Table 3.2 (CNG taxi)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'CAB_CNG', 'CNG cab or taxi', 'km', 0.000000, 2000.0000, 'TODO: ARAI / MoEFCC GHG Inventory CNG passenger vehicle table', 'Pending', 'https://www.araiindia.com', false, false, 'Cab or taxi', 12);

-- TODO: fill from CEA CO2 Baseline Database Version 19.0 grid factor multiplied by electric cab energy consumption (kWh per km)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'CAB_ELECTRIC', 'Electric cab or taxi', 'km', 0.000000, 2000.0000, 'TODO: CEA grid factor x EV taxi kWh per km', 'Pending', 'https://cea.nic.in/cdm-co2-baseline-database/', false, false, 'Cab or taxi', 13);

-- TODO: fill from CEA CO2 Baseline Database Version 19.0 grid factor multiplied by ARAI electric two-wheeler energy consumption (kWh per km)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'ELECTRIC_TWO_WHEELER', 'Electric two-wheeler', 'km', 0.000000, 3000.0000, 'TODO: CEA grid factor x ARAI electric two-wheeler kWh per km', 'Pending', 'https://cea.nic.in/cdm-co2-baseline-database/', false, false, 'Two-wheeler', 21);

-- TODO: fill from ARAI Emission Factor Database / CPCB Three-Wheeler Petrol Table
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'AUTO_RICKSHAW_PETROL', 'Auto-rickshaw (petrol)', 'km', 0.000000, 2000.0000, 'TODO: ARAI / CPCB Three-Wheeler Petrol Database', 'Pending', 'https://cpcb.nic.in', false, false, 'Three-wheeler', 31);

-- TODO: fill from CEA CO2 Baseline Database Version 19.0 grid factor multiplied by e-rickshaw / electric three-wheeler energy consumption (kWh per km)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'AUTO_RICKSHAW_ELECTRIC', 'Electric three-wheeler', 'km', 0.000000, 2000.0000, 'TODO: CEA grid factor x electric three-wheeler kWh per km', 'Pending', 'https://cea.nic.in/cdm-co2-baseline-database/', false, false, 'Three-wheeler', 32);

-- TODO: fill from UK DESNZ GHG Conversion Factors 2023 Business travel: land (Coach) or Indian state transport undertaking fleet report
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'BUS_INTERCITY', 'Intercity bus or coach', 'passenger-km', 0.000000, 5000.0000, 'TODO: UK DESNZ 2023 Business travel land (Coach)', 'Pending', 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2023', false, false, 'Bus', 41);

-- TODO: fill from CEA CO2 Baseline Database Version 19.0 grid factor combined with Indian municipal electric bus kWh per passenger-km telemetry
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'BUS_ELECTRIC', 'Electric bus', 'passenger-km', 0.000000, 3000.0000, 'TODO: CEA grid factor x electric bus kWh per passenger-km', 'Pending', 'https://cea.nic.in/cdm-co2-baseline-database/', false, false, 'Bus', 42);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'RAIL_LONG_DISTANCE', 'Long-distance rail', 'passenger-km', 0.035460, 10000.0000, 'UK DESNZ GHG Conversion Factors for Company Reporting (Business travel: land, Rail, National rail)', '2023', 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2023', true, true, 'Rail and metro', 52);

-- TODO: fill from UK DESNZ GHG Conversion Factors 2023 Business travel: air (Short-haul to/from UK, up to 3,700 km, select RF vs non-RF policy)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'FLIGHT_MEDIUM_HAUL', 'Medium-haul flight (international, up to 3,700 km)', 'km', 0.000000, 20000.0000, 'TODO: UK DESNZ 2023 Business travel air (Short-haul up to 3,700 km)', 'Pending', 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2023', false, false, 'Air', 61);

-- TODO: fill from UK DESNZ GHG Conversion Factors 2023 Business travel: sea (Ferry, Foot passenger)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'FERRY', 'Ferry (foot passenger)', 'passenger-km', 0.000000, 5000.0000, 'TODO: UK DESNZ 2023 Business travel sea (Ferry, Foot passenger)', 'Pending', 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2023', false, false, 'Water', 70);

-- TODO: needs an operator decision on methodology (direct emissions only)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'WALKING', 'Walking', 'km', 0.000000, 500.0000, 'TODO: Needs an operator decision on methodology (direct emissions only)', 'Pending', 'https://www.ipcc-nggip.iges.or.jp', false, false, 'Walking and cycling', 80);

-- TODO: needs an operator decision on methodology (direct emissions only)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('TRANSPORTATION', 'CYCLING', 'Cycling', 'km', 0.000000, 1000.0000, 'TODO: Needs an operator decision on methodology (direct emissions only)', 'Pending', 'https://www.ipcc-nggip.iges.or.jp', false, false, 'Walking and cycling', 81);

-- 3. Insert new ELECTRICITY modes (displayed under Electricity and energy)

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('ELECTRICITY', 'DIESEL_GENERATOR', 'Diesel generator', 'litre', 2.512060, 5000.0000, 'UK DESNZ GHG Conversion Factors for Company Reporting (Fuels, liquid fuels, Diesel average biofuel blend)', '2023', 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2023', true, true, 'Backup power', 20);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('ELECTRICITY', 'LPG_CYLINDER', 'LPG cooking cylinder', 'kg', 2.939290, 500.0000, 'UK DESNZ GHG Conversion Factors for Company Reporting (Fuels, gaseous fuels, LPG per tonne divided by 1000)', '2023', 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2023', true, true, 'Cooking fuel', 30);

-- TODO: fill from UK DESNZ GHG Conversion Factors 2023 Fuels: Gaseous fuels (Natural gas per cubic metre) or IPCC 2006 Vol. 2 Table 2.2
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('ELECTRICITY', 'PNG_PIPED_GAS', 'Piped natural gas (PNG)', 'SCM', 0.000000, 1000.0000, 'TODO: UK DESNZ 2023 Fuels Gaseous fuels (Natural gas, cubic metres)', 'Pending', 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2023', false, false, 'Cooking fuel', 31);

-- 4. Insert new FOOD modes (lifecycle dataset items explicitly labelled as not IPCC or EPA)

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Eggs global mean scaled to standard serving; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_EGG', 'Egg meal', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed LCA (Poore & Nemecek 2018; not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Meals', 7);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Fish farmed and wild-caught per serving; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_FISH', 'Fish meal', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed LCA (Poore & Nemecek 2018; not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Meals', 8);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Lamb & Mutton per serving; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MEAL_MUTTON', 'Mutton meal', 'serving', 0.000000, 20.0000, 'TODO: Peer-reviewed LCA (Poore & Nemecek 2018; not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Meals', 9);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Milk per kg converted with cited density per litre; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'MILK', 'Milk', 'litre', 0.000000, 100.0000, 'TODO: Peer-reviewed LCA (Poore & Nemecek 2018; not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Dairy and drinks', 20);

-- TODO: fill from peer-reviewed Indian dairy LCA (fermented curd/yogurt processing yield; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'CURD', 'Curd or yogurt', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed dairy LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Dairy and drinks', 21);

-- TODO: fill from peer-reviewed Indian dairy LCA (paneer cheese coagulation yield; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'PANEER', 'Paneer', 'kg', 0.000000, 50.0000, 'TODO: Peer-reviewed dairy LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Dairy and drinks', 22);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Tea + Milk recipe allocation per cup; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'TEA_WITH_MILK', 'Tea with milk', 'cup', 0.000000, 30.0000, 'TODO: Peer-reviewed beverage LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Dairy and drinks', 23);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Coffee + Milk recipe allocation per cup; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'COFFEE_WITH_MILK', 'Coffee with milk', 'cup', 0.000000, 30.0000, 'TODO: Peer-reviewed beverage LCA (not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Dairy and drinks', 24);

INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'RICE', 'Rice', 'kg', 4.450000, 100.0000, 'Poore and Nemecek 2018, Science (Table S1: Rice global mean; lifecycle dataset, not IPCC or EPA)', '2018', 'https://doi.org/10.1126/science.aaq0216', true, true, 'Staples and produce', 30);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Wheat & Rye adjusted for flour milling yield; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'WHEAT_FLOUR', 'Wheat flour (atta)', 'kg', 0.000000, 100.0000, 'TODO: Peer-reviewed LCA (Poore & Nemecek 2018 Wheat & Rye; not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Staples and produce', 31);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Peas and Other Pulses Indian dietary basket; lifecycle dataset, not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'PULSES', 'Pulses and lentils', 'kg', 0.000000, 100.0000, 'TODO: Peer-reviewed LCA (Poore & Nemecek 2018 Pulses; not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Staples and produce', 32);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Root Vegetables, Brassicas, Tomatoes and Other Vegetables basket; not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'VEGETABLES', 'Vegetables (mixed)', 'kg', 0.000000, 100.0000, 'TODO: Peer-reviewed LCA (Poore & Nemecek 2018 Vegetables; not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Staples and produce', 33);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Apples, Bananas, Citrus and Other Fruit basket; not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'FRUIT', 'Fruit (mixed)', 'kg', 0.000000, 100.0000, 'TODO: Peer-reviewed LCA (Poore & Nemecek 2018 Fruit; not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Staples and produce', 34);

-- TODO: fill from peer-reviewed LCA (Poore & Nemecek 2018 Eggs 4.67 kg CO2e per kg converted with cited per-egg weight; not IPCC or EPA)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('FOOD', 'EGGS', 'Eggs', 'piece', 0.000000, 200.0000, 'TODO: Peer-reviewed LCA (Poore & Nemecek 2018 Eggs; not IPCC or EPA)', 'Pending', 'https://doi.org/10.1126/science.aaq0216', false, false, 'Staples and produce', 35);

-- 5. Insert new SHOPPING modes (INR and USD pairs, matched to EPA USEEIO NAICS sectors)

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 316210 Footwear Manufacturing) converted to INR with stated RBI/Fed exchange rate and date
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_FOOTWEAR', 'Footwear (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 316210 Footwear Manufacturing converted to INR', 'Pending', 'https://www.epa.gov', false, false, 'Clothing and footwear', 3);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 316210 Footwear Manufacturing, SEF+MEF in USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_FOOTWEAR', 'Footwear (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 316210 Footwear Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Clothing and footwear', 4);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 335220 Major Household Appliance Manufacturing) converted to INR with stated exchange rate and date
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_HOUSEHOLD_APPLIANCES', 'Household appliances (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 335220 Major Household Appliance Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Electronics and appliances', 12);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 335220 Major Household Appliance Manufacturing, SEF+MEF in USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_HOUSEHOLD_APPLIANCES', 'Household appliances (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 335220 Major Household Appliance Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Electronics and appliances', 13);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 337120 Household and Institutional Furniture Manufacturing) converted to INR with stated exchange rate and date
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_FURNITURE', 'Furniture (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 337120 Household and Institutional Furniture Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Home and furniture', 20);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 337120 Household and Institutional Furniture Manufacturing, SEF+MEF in USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_FURNITURE', 'Furniture (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 337120 Household and Institutional Furniture Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Home and furniture', 21);

-- TODO: fill from EXIOBASE or weighted EPA USEEIO household goods basket converted to INR with stated exchange rate and date (no single NAICS sector match)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_HOUSEHOLD_GOODS', 'Household goods (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: Weighted household goods basket (no single USEEIO sector match, INR)', 'Pending', 'https://www.epa.gov', false, false, 'Home and furniture', 22);

-- TODO: fill from EXIOBASE or weighted EPA USEEIO household goods basket in USD (no single NAICS sector match)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_HOUSEHOLD_GOODS', 'Household goods (USD)', 'USD', 0.000000, 50000.0000, 'TODO: Weighted household goods basket (no single USEEIO sector match, USD)', 'Pending', 'https://www.epa.gov', false, false, 'Home and furniture', 23);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 323117 Books Printing / NAICS 339940 Office Supplies Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_BOOKS_STATIONERY', 'Books and stationery (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 323117 Books Printing / 339940 Office Supplies (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Personal and other', 30);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 323117 Books Printing / NAICS 339940 Office Supplies Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_BOOKS_STATIONERY', 'Books and stationery (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 323117 Books Printing / 339940 Office Supplies (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Personal and other', 31);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 325620 Toilet Preparation Manufacturing) converted to INR with stated exchange rate and date
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_PERSONAL_CARE', 'Personal care items (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 325620 Toilet Preparation Manufacturing (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Personal and other', 32);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 325620 Toilet Preparation Manufacturing, SEF+MEF in USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_PERSONAL_CARE', 'Personal care items (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 325620 Toilet Preparation Manufacturing (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Personal and other', 33);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 339920 Sporting and Athletic Goods / NAICS 339930 Doll, Toy, and Game Manufacturing) converted to INR
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_SPORTS_TOYS', 'Sports equipment and toys (INR)', 'INR', 0.000000, 1000000.0000, 'TODO: EPA USEEIO NAICS 339920 Sporting Goods / 339930 Toys (INR)', 'Pending', 'https://www.epa.gov', false, false, 'Personal and other', 34);

-- TODO: fill from EPA USEEIO Supply Chain GHG Emission Factors v1.3 (NAICS 339920 Sporting and Athletic Goods / NAICS 339930 Doll, Toy, and Game Manufacturing, USD)
INSERT INTO emission_factors (category, activity_type, display_name, unit, factor_kg_co2e, max_quantity, source_name, source_year, source_url, verified, active, mode_group, sort_order)
VALUES ('SHOPPING', 'SHOPPING_SPORTS_TOYS', 'Sports equipment and toys (USD)', 'USD', 0.000000, 50000.0000, 'TODO: EPA USEEIO NAICS 339920 Sporting Goods / 339930 Toys (USD)', 'Pending', 'https://www.epa.gov', false, false, 'Personal and other', 35);

