# DARKMODE ATMOS 7
Independent globe prototype with revised controls. Weather is not connected in this prototype.

To apply the controls to your existing weather deployment instead, copy the two darkmode-atmos-controls files to its root and add the following to its existing index.html (do not replace that index with the prototype):

Before </head>:
```html
<link rel="stylesheet" href="darkmode-atmos-controls.css">
```
Before </body>:
```html
<script src="darkmode-atmos-controls.js"></script>
```
Supports known version 3 weather control IDs and Leaflet zoom controls. Version 5 source was not available for verification. This patch does not fix API rate limits or CARTO authentication.
