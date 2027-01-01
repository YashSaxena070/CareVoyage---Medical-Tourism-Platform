-- Positions for the maps. The hospital or the agency enters them, nothing is guessed from an address.
ALTER TABLE hospitals ADD COLUMN latitude numeric(8, 5), ADD COLUMN longitude numeric(8, 5),
    ADD CONSTRAINT ck_hospitals_position CHECK (num_nonnulls(latitude, longitude) <> 1 AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180);
ALTER TABLE accommodations ADD COLUMN latitude numeric(8, 5), ADD COLUMN longitude numeric(8, 5),
    ADD CONSTRAINT ck_accommodations_position CHECK (num_nonnulls(latitude, longitude) <> 1 AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180);
-- The place where the driver waits
ALTER TABLE transport_bookings ADD COLUMN latitude numeric(8, 5), ADD COLUMN longitude numeric(8, 5),
    ADD CONSTRAINT ck_transport_position CHECK (num_nonnulls(latitude, longitude) <> 1 AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180);

CREATE TABLE airports (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    iata_code  varchar(3)    NOT NULL UNIQUE,
    name       varchar(120)  NOT NULL,
    city       varchar(80)   NOT NULL,
    latitude   numeric(8, 5) NOT NULL,
    longitude  numeric(8, 5) NOT NULL,
    created_at timestamptz   NOT NULL DEFAULT now(),
    updated_at timestamptz   NOT NULL DEFAULT now()
);
-- Positions from Wikidata (CC0)
INSERT INTO airports (iata_code, name, city, latitude, longitude) VALUES
    ('DEL', 'Indira Gandhi International Airport', 'Delhi', 28.55740, 77.08330),
    ('BOM', 'Chhatrapati Shivaji Maharaj International Airport', 'Mumbai', 19.08861, 72.86806),
    ('BLR', 'Kempegowda International Airport', 'Bengaluru', 13.19889, 77.70556),
    ('MAA', 'Chennai International Airport', 'Chennai', 12.98222, 80.16361),
    ('HYD', 'Rajiv Gandhi International Airport', 'Hyderabad', 17.23860, 78.42940),
    ('COK', 'Cochin International Airport', 'Kochi', 10.15194, 76.40194),
    ('CCU', 'Netaji Subhas Chandra Bose International Airport', 'Kolkata', 22.65389, 88.44667),
    ('AMD', 'Sardar Vallabhbhai Patel International Airport', 'Ahmedabad', 23.07722, 72.63472),
    ('PNQ', 'Pune Airport', 'Pune', 18.58222, 73.91972),
    ('JAI', 'Jaipur International Airport', 'Jaipur', 26.82417, 75.81222),
    ('GOI', 'Dabolim Airport', 'Goa', 15.38083, 73.83139),
    ('TRV', 'Thiruvananthapuram International Airport', 'Thiruvananthapuram', 8.48222, 76.92000),
    ('CJB', 'Coimbatore International Airport', 'Coimbatore', 11.03053, 77.04189),
    ('LKO', 'Chaudhary Charan Singh International Airport', 'Lucknow', 26.76194, 80.88333),
    ('ATQ', 'Sri Guru Ram Dass Jee International Airport', 'Amritsar', 31.70778, 74.79917),
    ('IXC', 'Chandigarh Airport', 'Chandigarh', 30.67333, 76.78861),
    ('NAG', 'Dr. Babasaheb Ambedkar International Airport', 'Nagpur', 21.09250, 79.04722),
    ('VTZ', 'Visakhapatnam Airport', 'Visakhapatnam', 17.97611, 83.50389);

-- Topics a person does not want by email. The website always shows everything.
ALTER TABLE users ADD COLUMN email_off text[] NOT NULL DEFAULT '{}';
