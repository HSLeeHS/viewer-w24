How to use

1) Run screenViewer app via signageapplauncher

luna-send -n 1 -f luna://com.palm.applicationManager/launch '{"id":"commercial.signage.signageapplauncher.debug", "params" : { "path" : "file:///usr/palm/applications/com.webos.app.commercial.lgpresenter.screenviewer/index.html"}}'


2) Run screenViewer app via SAM

luna-send -n 1 -f luna://com.webos.applicationManager/launch '{"id":"com.webos.app.commercial.lgpresenter.screenviewer"}'