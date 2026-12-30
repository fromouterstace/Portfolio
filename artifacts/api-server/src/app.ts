import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { healthCheckHandler } from "./routes/health";
import {
  addClickjackingHeaders,
  handleApiError,
  monitorApiRequest,
} from "./lib/security-monitor.js";

const app: Express = express();

app.use(addClickjackingHeaders);
app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json({ limit: "256kb" }));
app.use(express.urlencoded({ extended: false, limit: "256kb" }));
app.use(monitorApiRequest);

app.get("/", healthCheckHandler);
app.use("/api", router);
app.use(handleApiError);

export default app;
