import {server} from "./server.mts"
server.listen(8787,"127.0.0.1",()=>console.log("http://127.0.0.1:8787/events?id=INC-042"))
