const { getData } = require("../services/schedulerService");
const knapsack = require("../../../vehicle_scheduling_be/utils/knapsack");
const Log = require("../middleware/logger");

module.exports = async (req, res) => {

    try {

        await Log("backend", "info", "controller", "Scheduling started");

        const { vehicles, depots } = await getData();

        const result = [];
        const assignedIds = new Set();

        for (const depot of depots) {

            await Log(
                "backend",
                "info",
                "service",
                `Running scheduler for depot ${depot.ID}`
            );

            const available = vehicles.filter(v => !assignedIds.has(v.ID));

            const answer = knapsack(
                available,
                depot.MechanicHours
            );

            answer.vehicles.forEach(v => assignedIds.add(v.ID));

            result.push({
                DepotID: depot.ID,
                MechanicHours: depot.MechanicHours,
                TotalImpact: answer.impact,
                Vehicles: answer.vehicles
            });
        }

        await Log("backend", "info", "controller", "Scheduling completed");

        res.json(result);

    } catch (err) {

        await Log("backend", "fatal", "controller", err.message);

        res.status(500).json({
            error: err.message
        });

    }

};