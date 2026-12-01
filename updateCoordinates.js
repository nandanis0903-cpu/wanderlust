
if (process.env.NODE_ENV !== "production") {
    require("dotenv").config();
}

const mongoose = require("mongoose");
const mbxGeocoding = require("@mapbox/mapbox-sdk/services/geocoding");
const Listing = require("./models/listing.js");

const MONGO_URL = "mongodb://127.0.0.1:27017/wanderlust";

const geocodingClient = mbxGeocoding({
    accessToken: process.env.MAP_TOKEN
});

async function updateCoordinates() {
    try {
        await mongoose.connect(MONGO_URL);
        console.log("Connected to MongoDB!");

        // Find listings with missing coordinates
        const listings = await Listing.find({
            $or: [
                { geometry: { $exists: false } },
                { "geometry.coordinates": { $exists: false } },
                { "geometry.coordinates": { $size: 0 } }
            ]
        });

        console.log(`Found ${listings.length} listings to update.`);

        let updated = 0;
        let skipped = 0;

        for (let listing of listings) {
            try {
                const query = `${listing.location}, ${listing.country}`;

                const response = await geocodingClient
                    .forwardGeocode({
                        query: query,
                        limit: 1
                    })
                    .send();

                if (!response.body.features.length) {
                    console.log(`Location not found: ${query}`);
                    skipped++;
                    continue;
                }

                listing.geometry = response.body.features[0].geometry;

                await listing.save();

                console.log(`Updated: ${listing.title}`);
                console.log(listing.geometry.coordinates);

                updated++;

            } catch (err) {
                console.log(`Failed: ${listing.title}`, err.message);
                skipped++;
            }
        }

        console.log("-------------------------");
        console.log("Coordinate update complete!");
        console.log("Updated:", updated);
        console.log("Skipped:", skipped);

    } catch (err) {
        console.log("Error:", err);
    } finally {
        await mongoose.connection.close();
    }
}

if (!process.env.MAP_TOKEN) {
    console.log("MAP_TOKEN is missing in .env file!");
    process.exit(1);
}

updateCoordinates();
