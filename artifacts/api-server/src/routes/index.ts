import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import productsRouter from "./products";
import ordersRouter from "./orders";
import checkoutRouter from "./checkout";
import adminRouter from "./admin";
import customersRouter from "./customers";
import settingsRouter from "./settings";
import integrationsRouter from "./integrations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(productsRouter);
router.use(ordersRouter);
router.use(checkoutRouter);
router.use(adminRouter);
router.use(customersRouter);
router.use(settingsRouter);
router.use(integrationsRouter);

export default router;
