const axios = require("../config/axios");

async function Log(stack, level, pkg, message) {

    try{

        await axios.post("/logs",
        {
            stack,
            level,
            package:pkg,
            message
        },
        {
            headers:{
                Authorization:`Bearer ${process.env.TOKEN}`
            }
        });

    }
    catch(err){
        console.error("Logger error:", err.message);
    }

}

module.exports=Log;