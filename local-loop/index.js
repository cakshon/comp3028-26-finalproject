import "dotenv/config";
import app from "./src/app.js";

const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, "utf8") < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters.");
}

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});