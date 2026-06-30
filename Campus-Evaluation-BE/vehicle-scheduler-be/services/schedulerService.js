const axios = require("../config/axios");
const Log = require("../middleware/logger");

async function getData() {
    try {

        await Log("backend", "info", "service", "Fetching vehicles");

        const vehicles = await axios.get("/vehicles", {
            headers: {
                Authorization: `Bearer ${process.env.TOKEN}`
            }
        });

        await Log("backend", "info", "service", "Fetching depots");

        const depots = await axios.get("/depots", {
            headers: {
                Authorization: `Bearer ${process.env.TOKEN}`
            }
        });

        return {
            vehicles: vehicles.data.vehicles,
            depots: depots.data.depots
        };

    } catch (err) {

        await Log("backend", "error", "service", err.message);
        throw err;

    }
}

module.exports = { getData };