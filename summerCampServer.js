// imports
const path = require("path");
require("dotenv").config({path: path.resolve(__dirname, ".env"), quiet: true});
const {MongoClient, ServerApiVersion} = require("mongodb");
const express = require("express");
const app = express();
const portNum = process.argv[2];


// main function holding all code
async function main(){
    const uri = process.env.MONGO_CONNECTION_STRING;
    const databaseName = "CMSC335DB";
    const collectionName = "campApplicants";
    const client = new MongoClient(uri, { serverAPI: ServerApiVersion.v1});

    // Connect to client
    try{
        await client.connect();

        // Code for terminal
        process.stdout.write(`Web server started and running at http://localhost:${portNum}\n`);
        process.stdout.write("Stop to shutdown the server: ");
        process.stdin.setEncoding("utf8");
        process.stdin.on("readable", async () => {
            const dataInp = process.stdin.read();
            if (dataInp !== null){
                const command = dataInp.trim();

                //Check if user input Stop
                if (command.trim().toLowerCase() === "stop"){
                    process.stdout.write("Shutting down the server\n");
                    await client.close();
                    process.exit(0);
                }
            }
        });
    }catch(err){
        process.stderr.write(err.message);
    }
    
    // MongoDB constants
    const db = client.db(databaseName);
    const collection = db.collection(collectionName);

    // Code for express app
    // Parse data from form submission
    app.use(express.urlencoded({extended: true}));
    // Parse data from MongoDB API
    app.use(express.json());
    // Add static files
    app.use(express.static(path.join(__dirname, "public")));

    // Set template views
    app.set("view engine", "ejs");
    app.set("views", path.resolve(__dirname, "templates"));

    // Display homepage
    app.get("/", (request, response) => {
        response.render("home", {
            appUrl: "/application",
            reviewAppUrl: "/reviewApplication",
            gpaUrl: "/adminGPA",
            removeAppUrl: "/removeApplication"
        });
    });

    // Display Application Page
    app.get("/application", (request, response) => {
        response.render("application", {
            processAppUrl: "/processApplication",
            homeUrl: "/"
        });
    });

    // Display processApplication after submission of Application Page
    app.post("/processApplication", async (request, response) => {
        const name = request.body.name;
        const email = request.body.email;
        const gpa = parseFloat(parseFloat(request.body.gpa).toFixed(1));
        const backgroundInfo = request.body.backgroundInfo;

        // Object for MongoDB upload
        const appInfo = {name: name, email: email, gpa: gpa, backgroundInfo: backgroundInfo};
        
        // Upload to MongoDB server
        await collection.insertOne(appInfo);

        response.render("processApplication", {
            name: name,
            email: email,
            gpa: gpa,
            backgroundInfo: backgroundInfo,
            homeUrl: "/"
        });
    });

    // Display Review Application
    app.get("/reviewApplication", (request, response) => {
        response.render("reviewApplication", {
            processReviewAppUrl: "/processReviewApplication",
            homeUrl: "/"
        });
    });

    // Display Process Review Application
    app.post("/processReviewApplication", async (request, response) =>{
        const email = request.body.email;

        // Filter for specific email in MongoDB
        const filter = {email: email};
        const result = await collection.findOne(filter);
        let userInfo;

        // Check if a user with the email exists
        if (!result){
            userInfo = {
                name: "NONE",
                email: "NONE",
                gpa: "NONE",
                backgroundInfo: "NONE",
                homeUrl: "/"
            }
        }else{
        // Create a new object
        userInfo = {
            name: result.name,
            email: result.email,
            gpa: result.gpa,
            backgroundInfo: result.backgroundInfo,
            homeUrl: "/"
        }
        }

        // Render page
        response.render("processReviewApplication", userInfo);
    });

    // Display admin GPA page
    app.get("/adminGPA", (request, response) => {
        response.render("adminGPA", {
            processAdminGPAUrl: "/processAdminGPA",
            homeUrl: "/"
        });
    });

    // Display process admin GPA page
    app.post("/processAdminGPA", async (request, response) => {
        // Get target GPA
        const targetGpa = parseFloat(request.body.targetGpa);

        // Filter for MongoDB
        const filter = {gpa: {$gte: targetGpa}};
        const result = await collection.find(filter);
        const targetArr = await result.toArray();

        // Create user table
        let gpaTable = 
        `<table style="border: 1px solid black;">
            <thead>
                <tr> 
                    <th style="border: 1px solid black;">Name</th>
                    <th style="border: 1px solid black;">GPA</th>
                </tr>
            </thead>`;

        // Check if there are values to filter
        if (targetArr){
            // Loop through each user who passes the filter and add to the table
            for (const user of targetArr){
            gpaTable +=
                `<tr>
                    <td style="border: 1px solid black;">${user.name}</td>
                    <td style="border: 1px solid black;">${user.gpa}</td>
                </tr>`;
            }
        }

        // Add the end of the table
        gpaTable += `</table>`;

        // Render the process admin gpa page
        response.render("processAdminGPA", {
            homeUrl: "/",
            gpaTable: gpaTable
        });
    });

    // Display remove applications page
    app.get("/removeApplication", (request, response) => {
        response.render("removeApplication", {
            processRemoveAppUrl: "/processRemoveApplication",
            homeUrl: "/"
        });
    });

    // Display process remove application page
    app.post("/processRemoveApplication", async (request, response) => {
        // Delete all applicants
        const filter = {};
        const result = await collection.deleteMany(filter);
        const appRemoved = result.deletedCount;
        
        // Render the page
        response.render("processRemoveApplication", {
            appRemoved: appRemoved,
            homeUrl: "/"
        });
    });

    app.listen(portNum);
}

main();