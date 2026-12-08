// Carga .env.local / .env para scripts de línea de comandos.
import { config } from "dotenv";
config({ path: ".env.local" });
config();
