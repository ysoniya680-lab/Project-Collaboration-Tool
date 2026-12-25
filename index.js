const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const http = require('http');
const {Server} = require('socket.io');
const mainRouter = require("./routes/main.router");
const fileRouter = require("./routes/file.router");

const yargs = require('yargs');
const { hideBin } = require("yargs/helpers");
const {initRepo} = require('./controllers/init');
const{ addRepo }=require("./controllers/add");
const{ commitRepo }=require("./controllers/commit");
const{ pushRepo }=require("./controllers/push");
const{ pullRepo }=require("./controllers/pull");
const{ revertRepo }=require("./controllers/revert");
dotenv.config();


yargs(hideBin(process.argv))
.command(
    'start',"Starts a new server",{},startServer
)
.command(
    'init',"Initialize a new repository",{},initRepo
)
.command(
    "add <file>", "Add a file to the repository",(yargs)=>{yargs.positional("file",{
        describe: "File to add to the staging area",
        type: "string",
    });
},
(argv) => {
    addRepo(argv.file);
}
).command(
    "commit <message>", "Commit the staged files",(yargs)=>{yargs.positional("message",{
        describe: "commit message",
        type: "string",
    });
},
(argv) => {
    commitRepo(argv.message);
}
)
.command("push","Push commits to S3", {}, pushRepo)
.command("pull","Pull commits from S3", {}, pullRepo)
.command(
    "revert <commitID>",
    "Revert to a specific commit",
    (yargs)=>{
        yargs.positional("commitID",{
            describe: "Commit ID to revert to",
            type: "string",
        });
    },
    (argv)=>{
        revertRepo(argv.commitID);
    }
)
.demandCommand(1,"You need at least one command")
.help().argv;

function startServer() {
    const app = express();
    const port = process.env.PORT || 3000;

    app.use(cors({ origin: "*" }));
    app.use(express.json());
    app.use(bodyParser.json());

    const mongoURI = process.env.MongoDB_URI;

    mongoose
        .connect(mongoURI)
        .then(() => console.log("MongoDB connected!"))
        .catch((err) => console.error("Unable to connect:", err));

    // Routes
    app.use("/", mainRouter);
    app.use("/files", fileRouter);

    // Socket.io
    const httpServer = http.createServer(app);

    const io = new Server(httpServer, {
        cors: {
            origin: "*",
            methods: ["GET", "POST"],
        },
    });

    io.on("connection", (socket) => {
        socket.on("joinRoom", (userID) => {
            console.log("User joined:", userID);
            socket.join(userID);
        });
    });

    mongoose.connection.once("open", () => {
        console.log("CRUD operations called");
    });

    httpServer.listen(port, () => {
        console.log(`Server is running on PORT ${port}`);
    });
}
