# WORLD AIRPORT & CITY

A bilingual (Arabic / English) airport and city guide published as a static website.

## Current features

- Search airports worldwide using the OurAirports dataset.
- View airport locations on an OpenStreetMap-powered Leaflet map.
- Filter large, medium, and small airports.
- Save favourite airports in the current browser.
- Open external flight-information sources for departures and arrivals.
- Search nearby hotels, taxis, car rentals, and public transport using OpenStreetMap data.
- Export and import a backup of locally saved business drafts.
- Install the website as a PWA where the browser supports installation; cache the basic app shell for limited offline access.

## Important data limitations

- Airport data and nearby places require an internet connection to load or refresh.
- Flight links open external providers; the site does not currently provide a verified live flight feed.
- Airport disruption alerts are not connected to a verified live source.
- Favourite airports and business drafts are stored in browser local storage on one device. They are not user accounts and do not sync between devices.
- The company form is currently a local draft form, not a public central registration service.

## Central backend

The planned API, account model, company listing workflow, and security requirements are documented in [backend/README.md](backend/README.md). That document is a specification only: no API or central database has been deployed yet.

## Run locally

Open `index.html` through a local static web server. The map and data services require internet access.

## Data and map attribution

- Airport dataset: [OurAirports](https://ourairports.com/data/)
- Map data and tiles: [OpenStreetMap](https://www.openstreetmap.org/copyright)
- Nearby places: OpenStreetMap / Overpass API

## Project deployment

The public website is hosted through GitHub Pages:
https://cvalkair2020-dotcom.github.io/WORLD-AIRPORT-CITY/
