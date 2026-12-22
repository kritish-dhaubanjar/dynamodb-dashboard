import { Router } from "express";
import * as ConnectionController from "../controllers/connection.controller";
import { validateConnection } from "../validators/database.validators";

const router = Router();

router.get("/", ConnectionController.index);
router.post("/", [validateConnection], ConnectionController.create);
router.delete("/:id", ConnectionController.destroy);

export default router;
