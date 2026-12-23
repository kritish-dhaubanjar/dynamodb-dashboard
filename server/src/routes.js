import { Router } from "express";

import connection from "./middlewares/connection";
import itemRoutes from "./routes/item.routes";
import tableRoutes from "./routes/table.routes";
import databaseRoutes from "./routes/database.routes";
import connectionRoutes from "./routes/connection.routes";

const router = Router();

router.use("/database/connections", connectionRoutes);

router.use(connection);
router.use("/tables", tableRoutes);
router.use("/tables", itemRoutes);
router.use("/database", databaseRoutes);

export default router;
