Title: Exploring graph traversals with US Flight Data

Team Members: Ethan Neylan, Manas Erramilli

Our project uses real U.S. flight data (190 airports and 2,239 routes from OpenFlights) to visualize and explain three common graph algorithms: Prim's, Kruskal's, and Dijkstra's. Prim's and Kruskal's both find the cheapest way to connect every airport, keeping the set of routes with the fewest total miles. We show them side by side on two maps: Prim's grows one network outward from a starting airport the user picks, while Kruskal's checks every route from shortest to longest and keeps it unless it would make a loop. The user can play the algorithms or go step by step to see which route each one keeps and why. A chart below tracks the total miles each has kept at every step, and a second chart shows how much work (comparisons and checks) and time each one needed. Finally, we visualize Dijkstra's algorithm finding the shortest trip between two airports the user chooses, measured in either the fewest miles or the fewest flights.

algorithms.js: the implementation for the 3 algorithms
dijkstra-view.js: Code for the dijkstras visualization
main.js: Loads the data and starts the tabs for each visulization
mst-view.js: Code for showing prims vs kruskals
shared.js: Code for drawing the us map and other elements shared between both the mst(minimum spanning tree) section and the Dijkstras part.

https://openflights.org/data.php
https://github.com/jpatokal/openflights/tree/master/data

Specifically used airports.dat and routes.dat.