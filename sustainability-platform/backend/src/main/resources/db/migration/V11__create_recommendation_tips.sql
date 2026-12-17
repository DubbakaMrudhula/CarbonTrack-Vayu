-- V11__create_recommendation_tips.sql
-- Create recommendation tips table and seed factual, non-moralizing tips for mode groups and categories.

CREATE TABLE recommendation_tips (
    id BIGSERIAL PRIMARY KEY,
    activity_type VARCHAR(100) NULL,
    mode_group VARCHAR(100) NULL,
    category VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    alternative_activity_type VARCHAR(100) NULL,
    comparison_note VARCHAR(300) NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_recommendation_tips_category CHECK (category IN ('TRANSPORTATION', 'ELECTRICITY', 'FOOD', 'SHOPPING'))
);

CREATE INDEX idx_recommendation_tips_category ON recommendation_tips (category);
CREATE INDEX idx_recommendation_tips_activity_type ON recommendation_tips (activity_type);
CREATE INDEX idx_recommendation_tips_mode_group ON recommendation_tips (mode_group);

-- Seed category-level fallback tips
INSERT INTO recommendation_tips (category, activity_type, mode_group, title, body, alternative_activity_type, comparison_note, sort_order, active)
VALUES
    ('TRANSPORTATION', NULL, NULL, 'General transportation guidance', 'Combining separate vehicle trips and selecting public transit or rail reduces total vehicle fuel consumption.', NULL, NULL, 1, true),
    ('ELECTRICITY', NULL, NULL, 'General electricity guidance', 'Turning off inactive equipment and shifting thermal loads lowers household electricity usage.', NULL, NULL, 2, true),
    ('FOOD', NULL, NULL, 'General dietary guidance', 'Incorporating seasonal vegetables, whole grains and legumes into weekly meals reduces agricultural supply chain requirements.', NULL, NULL, 3, true),
    ('SHOPPING', NULL, NULL, 'General purchasing guidance', 'Maintaining current possessions and selecting durable items reduces recurring manufacturing lifecycle emissions.', NULL, NULL, 4, true);

-- Seed Transportation tips
INSERT INTO recommendation_tips (category, activity_type, mode_group, title, body, alternative_activity_type, comparison_note, sort_order, active)
VALUES
    ('TRANSPORTATION', 'CAR_PETROL', 'Car (own)', 'Electric vehicle alternative', 'Switching from petrol car trips to an electric vehicle lowers operational tailpipe emissions.', 'CAR_EV', 'Assumes the same distance.', 10, true),
    ('TRANSPORTATION', NULL, 'Car (own)', 'Vehicle occupancy and trip planning', 'Planning consolidated driving routes avoids repeated cold engine starts that consume additional fuel.', NULL, NULL, 11, true),
    ('TRANSPORTATION', NULL, 'Two-wheeler', 'Two-wheeler maintenance', 'Maintaining correct tyre pressure and clean engine filters preserves rated motorcycle fuel economy.', NULL, NULL, 12, true),
    ('TRANSPORTATION', NULL, 'Public transit', 'City bus transit', 'Urban buses transport multiple passengers per vehicle run, spreading engine emissions across riders.', NULL, NULL, 13, true),
    ('TRANSPORTATION', 'FLIGHT_SHORT_HAUL', 'Flight', 'Intercity rail alternative', 'Choosing electrified passenger rail over domestic flights avoids high altitude aviation fuel combustion.', 'RAIL_LONG_DISTANCE', 'Assumes the same route distance.', 14, true),
    ('TRANSPORTATION', NULL, 'Flight', 'Direct flight routing', 'Direct flights avoid intermediate landing and takeoff cycles, which represent the most fuel intensive phases of air travel.', NULL, NULL, 15, true),
    ('TRANSPORTATION', NULL, 'Rail and metro', 'Passenger rail usage', 'Electric suburban trains and metro systems draw power from centralized grid distribution rather than individual vehicle fuel tanks.', NULL, NULL, 16, true);

-- Seed Electricity tips
INSERT INTO recommendation_tips (category, activity_type, mode_group, title, body, alternative_activity_type, comparison_note, sort_order, active)
VALUES
    ('ELECTRICITY', 'ELECTRICITY_GRID', 'Grid electricity', 'Rooftop solar electricity', 'Generating electricity from on site solar photovoltaic panels produces operational energy without burning fossil fuels.', 'ELECTRICITY_SOLAR', 'Assumes equivalent kilowatt-hour generation.', 20, true),
    ('ELECTRICITY', NULL, 'Grid electricity', 'Appliance power management', 'Using timer plugs and disconnecting standby electronics stops continuous passive power draw.', NULL, NULL, 21, true),
    ('ELECTRICITY', NULL, 'Backup power', 'Battery storage backup', 'Battery energy storage systems supply backup electricity without on site diesel combustion.', NULL, NULL, 22, true),
    ('ELECTRICITY', NULL, 'Cooking fuel', 'Induction cooking efficiency', 'Electric induction surfaces transfer thermal energy directly into magnetic cookware with high heat transfer efficiency.', NULL, NULL, 23, true),
    ('ELECTRICITY', NULL, 'Renewable electricity', 'Off-peak power alignment', 'Running high capacity home appliances during daytime solar generation hours aligns demand with clean energy production.', NULL, NULL, 24, true);

-- Seed Food tips
INSERT INTO recommendation_tips (category, activity_type, mode_group, title, body, alternative_activity_type, comparison_note, sort_order, active)
VALUES
    ('FOOD', 'CHICKEN_KG', 'Meat, fish and eggs by weight', 'Plant protein alternative', 'Substituting tofu or legumes for poultry meat reduces agricultural feed crop and water requirements.', 'TOFU', 'Assumes equal product weight in kilograms.', 30, true),
    ('FOOD', NULL, 'Meat, fish and eggs by weight', 'Plant based protein diversity', 'Pulses, lentils and soy products provide complete amino acid profiles with lower land use intensity than livestock.', NULL, NULL, 31, true),
    ('FOOD', NULL, 'Indian breakfast and snacks', 'Steamed breakfast preparations', 'Steamed preparations like idli require less cooking oil and thermal energy than deep fried snacks.', NULL, NULL, 32, true),
    ('FOOD', NULL, 'Rice dishes', 'Vegetable rice preparation', 'Vegetable and lentil rice preparations carry lower agricultural footprints than red meat composite rice dishes.', NULL, NULL, 33, true),
    ('FOOD', NULL, 'More meal types', 'Plant forward dining', 'Dishes formulated with legumes, tubers and seasonal vegetables have lower lifecycle emissions than ruminant meat dishes.', NULL, NULL, 34, true),
    ('FOOD', NULL, 'Restaurant and takeaway', 'Order portion planning', 'Selecting measured order portions when eating at restaurants avoids unconsumed food waste.', NULL, NULL, 35, true),
    ('FOOD', NULL, 'Plant proteins', 'Nitrogen fixing legume crops', 'Lentils and beans fix nitrogen biologically in farm soil, lessening industrial fertilizer production demands.', NULL, NULL, 36, true),
    ('FOOD', NULL, 'Dairy and eggs', 'Chilled dairy preservation', 'Maintaining refrigerator temperatures below four degrees Celsius prolongs dairy freshness and prevents premature spoilage.', NULL, NULL, 37, true),
    ('FOOD', NULL, 'Plant-based milks', 'Grain and legume milks', 'Plant beverages pressed from soy, oats or almonds produce less enteric methane than dairy livestock operations.', NULL, NULL, 38, true),
    ('FOOD', NULL, 'Staples and produce', 'Produce storage conditions', 'Storing onions and potatoes in dry, ventilated storage prevents early sprouting and food decay.', NULL, NULL, 39, true),
    ('FOOD', NULL, 'Drinks', 'Filtered tap water', 'Drinking purified municipal tap water avoids the plastic polymer manufacturing required for single use bottled water.', NULL, NULL, 40, true),
    ('FOOD', NULL, 'Packaged food', 'Bulk dry groceries', 'Procuring dry staples like flour, rice and lentils in larger containers reduces packaging surface area per kilogram.', NULL, NULL, 41, true),
    ('FOOD', NULL, 'Food waste', 'Aerobic composting', 'Composting leftover organic kitchen trimmings aerobically avoids anaerobic decomposition in landfills.', NULL, NULL, 42, true);

-- Seed Shopping tips
INSERT INTO recommendation_tips (category, activity_type, mode_group, title, body, alternative_activity_type, comparison_note, sort_order, active)
VALUES
    ('SHOPPING', NULL, 'Clothing and accessories', 'Garment care and mending', 'Repairing garments and washing clothes in cold water lengthens fabric life and defers replacement purchases.', NULL, NULL, 50, true),
    ('SHOPPING', NULL, 'Electronics', 'Electronics longevity and maintenance', 'Replacing worn device batteries and keeping internal fans clean extends computer and phone operating lifetimes.', NULL, NULL, 51, true),
    ('SHOPPING', NULL, 'Home and garden', 'Durable household furnishings', 'Selecting solid wood or modular repairable furniture reduces the frequency of whole item disposal.', NULL, NULL, 52, true),
    ('SHOPPING', NULL, 'Vehicles', 'Vehicle mechanical maintenance', 'Following scheduled fluid checks and engine tune ups ensures vehicles run at manufacturer efficiency standards.', NULL, NULL, 53, true),
    ('SHOPPING', NULL, 'Personal and other', 'Library and digital reading', 'Borrowing library books or utilizing electronic reading devices eliminates physical paper printing and binding materials.', NULL, NULL, 54, true),
    ('SHOPPING', NULL, 'Health and baby', 'Reusable care accessories', 'Employing washable cloth alternatives for compatible personal care routines decreases single use manufacturing waste.', NULL, NULL, 55, true),
    ('SHOPPING', NULL, 'Household consumables', 'Concentrated cleaning refills', 'Purchasing concentrated cleaning formulas and reusing dispenser bottles decreases plastic bottle freight weight.', NULL, NULL, 56, true),
    ('SHOPPING', NULL, 'Services and leisure', 'Digital network efficiency', 'Streaming audio and video over local broadband Wi-Fi channels utilizes less transmission power than cellular towers.', NULL, NULL, 57, true),
    ('SHOPPING', NULL, 'Second-hand', 'Second-hand goods utilization', 'Purchasing refurbished electronic devices and pre owned items eliminates primary manufacturing and material extraction phases.', NULL, NULL, 58, true);

