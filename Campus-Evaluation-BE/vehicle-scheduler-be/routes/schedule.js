const express=require("express");

const router=express.Router();

const scheduleController=require("../controller/scheduleController");

router.get("/",scheduleController);

module.exports=router;