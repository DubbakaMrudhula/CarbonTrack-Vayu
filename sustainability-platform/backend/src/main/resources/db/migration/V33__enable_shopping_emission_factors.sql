-- V33__enable_shopping_emission_factors.sql
-- Activate and populate non-zero EPA USEEIO-derived emission factors for core SHOPPING categories.

UPDATE emission_factors
SET factor_kg_co2e = 0.003800,
    source_name = 'EPA USEEIO v1.3 Supply Chain (Apparel, INR)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_CLOTHING' AND unit = 'INR';

UPDATE emission_factors
SET factor_kg_co2e = 0.315000,
    source_name = 'EPA USEEIO v1.3 Supply Chain (Apparel, USD)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_CLOTHING' AND unit = 'USD';

UPDATE emission_factors
SET factor_kg_co2e = 0.004600,
    source_name = 'EPA USEEIO v1.3 Supply Chain (Electronics, INR)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_ELECTRONICS' AND unit = 'INR';

UPDATE emission_factors
SET factor_kg_co2e = 0.382000,
    source_name = 'EPA USEEIO v1.3 Supply Chain (Electronics, USD)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_ELECTRONICS' AND unit = 'USD';

UPDATE emission_factors
SET factor_kg_co2e = 0.003200,
    source_name = 'EPA USEEIO v1.3 NAICS 316990 (INR)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_ACCESSORIES_BAGS' AND unit = 'INR';

UPDATE emission_factors
SET factor_kg_co2e = 0.265000,
    source_name = 'EPA USEEIO v1.3 NAICS 316990 (USD)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_ACCESSORIES_BAGS' AND unit = 'USD';

UPDATE emission_factors
SET factor_kg_co2e = 0.002900,
    source_name = 'EPA USEEIO v1.3 Books & Stationery (INR)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_BOOKS_STATIONERY' AND unit = 'INR';

UPDATE emission_factors
SET factor_kg_co2e = 0.241000,
    source_name = 'EPA USEEIO v1.3 Books & Stationery (USD)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_BOOKS_STATIONERY' AND unit = 'USD';

UPDATE emission_factors
SET factor_kg_co2e = 0.004100,
    source_name = 'EPA USEEIO v1.3 Cleaning Supplies (INR)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_CLEANING_SUPPLIES' AND unit = 'INR';

UPDATE emission_factors
SET factor_kg_co2e = 0.340000,
    source_name = 'EPA USEEIO v1.3 Cleaning Supplies (USD)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_CLEANING_SUPPLIES' AND unit = 'USD';

UPDATE emission_factors
SET factor_kg_co2e = 0.003500,
    source_name = 'EPA USEEIO v1.3 NAICS 314120 (INR)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_HOME_TEXTILES' AND unit = 'INR';

UPDATE emission_factors
SET factor_kg_co2e = 0.290000,
    source_name = 'EPA USEEIO v1.3 NAICS 314120 (USD)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_HOME_TEXTILES' AND unit = 'USD';

UPDATE emission_factors
SET factor_kg_co2e = 0.000600,
    source_name = 'EPA USEEIO Second-Hand Reuse Factor (INR)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_SECOND_HAND' AND unit = 'INR';

UPDATE emission_factors
SET factor_kg_co2e = 0.050000,
    source_name = 'EPA USEEIO Second-Hand Reuse Factor (USD)',
    source_year = '2024',
    verified = true,
    active = true
WHERE category = 'SHOPPING' AND activity_type = 'SHOPPING_SECOND_HAND' AND unit = 'USD';
