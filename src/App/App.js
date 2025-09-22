/*
  * SPDX-FileCopyrightText: Copyright 2023 LG Electronics Inc.
  * SPDX-License-Identifier: LicenseRef-LGE-Proprietary
  */
import { Component } from 'preact';
import { Provider, connect } from 'preact-smitty';

import store from './State';
window.store = store;

import MainView from '../views/MainView';

import adapter from 'webrtc-adapter'; // FIXME - this takes up a ton of bundle size, see if we can remove it or restrict it to Chrome
import SimpleWebRTC from 'simplewebrtc';

// close app when it is not foreground 
// app close it self when visiblity changes from visible to hidden
// app scenario hidden -> visible -> hidden (we close the app)
var pastVisiblity = "hidden";
document.addEventListener("visibilitychange", function() {
	if(pastVisiblity === "visible"){
		window.close();
	}
	pastVisiblity = document.visibilityState;
});

let mapStateToProps = (state, props) => {
	let newState = Object.assign(props, state);
	return newState;
};

function debounce(func, wait, immediate) {
	var timeout;
	return function() {
		var context = this, args = arguments;
		var later = function() {
			timeout = null;
			if (!immediate) func.apply(context, args);
		};
		var callNow = immediate && !timeout;
		clearTimeout(timeout);
		timeout = setTimeout(later, wait);
		if (callNow) func.apply(context, args);
	};
};

const AppBase = connect(mapStateToProps)(
	class AppBase extends Component {
		constructor({server, port, actions}) {
			super();
			this.peers = {};
			this.peersNoti = {};
			this.state = {};
			this.peerScreenQueue = [];
			port = 4010;
			if (port) {
				let socket = new WebSocket('ws://' + (server || 'localhost') + ':' + port);
				actions.setSocket(socket);
			}
			this.peerQueueDispatch = this.peerQueueDispatch.bind(this);
			this.handleVideoInterrupted = this.handleVideoInterrupted.bind(this);
			this.handleVideoPlaying = this.handleVideoPlaying.bind(this);
			this.updatePeers = debounce(() => {
				actions.updatePeers(this.peers)
			}, 300);
			this.cmdLoopTimer = setInterval(this.peerQueueDispatch, 300);
		}

		peerQueueDispatch() {
			let peerId;

			if (!this.peerScreenQueue.length)
				return;

			peerId = this.peerScreenQueue.pop();
			this.peerScreenQueue = [];
			this.switchScreen(peerId);
		}

		pushPeerScreen(peerId) {
			this.peerScreenQueue.push(peerId);
		}

		getNoti(peerId) {
			return (typeof this.peersNoti[peerId] !== "undefined" ? this.peersNoti[peerId].peerState : "init");
		}

		updateNoti(peerId, peerState) {
			let oldState = this.getNoti(peerId);
			peerState = (typeof peerState !== "undefined" && peerState != null) ? peerState : oldState;
			console.log("Changing State [" + peerId + "] " + peerState + " <= " + oldState + " max:" + this.props.maximizedPeer);

			//Update State
			this.peersNoti[peerId] = {
				peerState: peerState
			}

			//Minimize Screen, Show Noti
			if (this.props.maximizedPeer === ""
				|| this.props.maximizedPeer === peerId)
				{

				if (peerState == "requestMinimize") {
					this.actions.requestMinimize({
						peerId: peerId
					});
				} else if (peerState == "userWindowMinimized") {
					this.actions.userWindowMinimized({
						peerId: peerId
					});
				} else if (peerState == "userWindowClosed") {
					this.actions.userWindowClosed({
						peerId: peerId
					});
				} else if (peerState == "userWindowRestored") {
					this.actions.userWindowRestored({
						peerId: peerId
					});
				}
			}

			//Show Screen
			if (peerState == "requestMaximize") {
					this.actions.requestMaximize({
						peerId: peerId
					});
			}
		}

		updatePeer(peer, readyToStream) {
			if (typeof peer == 'undefined') {
				console.warn('Peer was undefined');
				return;
			}

			console.log('updatePeer Start ['+ peer.id + ']');

			if (typeof peer == 'string') {
				let foundPeers = this.webrtc.getPeers(peer, 'channel', 'companion');
				if (foundPeers.length > 0) {
					peer = foundPeers[0];
				} else if (this.peers[peer]) {
					peer = this.peers[peer];
				}
				if (typeof peer === "string") {
					console.warn('Unable to locate specified peer');
					return;
				}
			}
			if (peer.roomType === "screen") {
				console.warn("Ignoring screen share peers");
				return;
			}

			//update for peers table
			let newReadyValue = typeof readyToStream !== "undefined" ? readyToStream : (typeof this.peers[peer.id] !== "undefined" ? this.peers[peer.id].readyToStream : false);

			this.peers[peer.id] = {
				name: peer.nick,
				id: peer.id,
				type: peer.peerType,
				readyToStream: newReadyValue,
				thumbnailPath: ""
			};

			// Filter out dead peers
			if (peer.closed) {
				delete this.peers[peer.id];
			}

			console.log('updatePeer End');
			this.updatePeers();
		}

		sendMinimize(maxPeerId) {
			this.webrtc.getPeers(null, 'channel', 'companion').forEach((peer) => {
				if (peer.id !== maxPeerId) {
					console.log("shouldMinimize: " + peer.id + " max:" + maxPeerId);
					peer.send('shouldMinimize', {});
				}
			});
		}

		sendMaximize(maxPeerId) {
			this.webrtc.getPeers(maxPeerId, 'channel').forEach((peer) => {
				console.log("shouldMaximize: " + peer.id);
				let noti = this.getNoti(maxPeerId);
				console.log("shouldMaximize: CHECK NOTI " + noti);
				console.log("update document Title:" + peer.nick);
				document.title = peer.nick

				if (noti === "userWindowMinimized" || noti === "userWindowClosed") {
					this.updateNoti(maxPeerId, noti);
					peer.send('shouldMaximize', {});
				} else {
					peer.send('shouldMaximize', {});
					peer.send('shouldStream', {});
				}
			});
		}

		switchScreen(maxPeerId) {
			console.log("switchScreen: " + maxPeerId);
			if (this.webrtc) {
				this.sendMinimize(maxPeerId);
				if (maxPeerId !== "") {
					this.sendMaximize(maxPeerId);
				}
			}
		}

		initWebRTC(server, sessionToken) {
			if (!this.webrtc) {
				window.webrtc = this.webrtc = new SimpleWebRTC({
					url: "http://" + (server || 'localhost') + ":4001/",
					nick: "LGPresenter",
					peerType: "lgpresenter",
					localVideoEl: "",
					remoteVideosEl: "",
					enableDataChannels: false,
					localVideo: {
						autoplay: false
					},
					media: {
						audio: false,
						video: false
					},
					autoRequestMedia: false,
					debug: false,
					detectSpeakingEvents: false
				});

			this.webrtc.on('connectionReady', () => {
				console.log("connectionReady");
			});
			this.webrtc.on("readyToCall", () => {
				this.webrtc.joinRoom(sessionToken);
				this.webrtc.connection.on('disconnect', () => {
					this.peers = [];
					this.updatePeers();
					setTimeout(() => {
						window.location.reload();
					}, 100);
				});
			});
			this.webrtc.on('message', (message) => {
				switch (message.type) {
					case 'readyToStream':
						this.updatePeer(message.from, !!message.payload.haveLocalScreen);
						if (this.props.maximizedPeer == message.from) {
							if (!this.state.srcObject) {
								this.pushPeerScreen(message.from);
							}
						}

						peerId = message.from
						console.log("readyToStream");
						this.actions.readyToStream({
							peerId: peerId
						});

						break;
					case 'requestMinimize':
					case 'requestMaximize':
					case 'userWindowMinimized':
					case 'userWindowClosed':
					case 'userWindowRestored':
						this.updateNoti(message.from, message.type);
						break;
				}
			});
			this.webrtc.on('createdPeer', (peer) => {
				this.updatePeer(peer);
			});
			this.webrtc.on('peerConnected', (peer) => {
				this.updatePeer(peer);
			});
			this.webrtc.on('peerDisconnected', (peer) => {
				if (this.props.maximizedPeer === peer.id) {
					this.setState({
						srcObject: false
					});
				}
				if (peer.roomType === "channel") {
					this.updatePeer(peer, false); // Remove peer from Connect panel in WB
				}
			});
			this.webrtc.on('nickChanged', (peer) => {
				this.updatePeer(peer);
			});
			this.webrtc.on('peerTypeChanged', (peer) => {
				this.updatePeer(peer);
			});
			this.webrtc.on('videoAdded', (stream, peer) => {
				this.setState({
					srcObject: stream
				});
				this.updateNoti(peer.id, 'userWindowRestored');
			});
			this.webrtc.on('videoRemoved', (element, peer) => {
				if (this.props.maximizedPeer === "" || this.props.maximizedPeer === peer.id) {
					this.setState({
						srcObject: false
					});
					if (peer.minimizedResolver) {
						peer.minimizedResolver.resolve();
					}
				}
			});
			this.webrtc.connect();
		}
	}

		componentWillReceiveProps({sessionToken, iceServerStatus, maximizedPeer, shouldPlay, actions, server, isDebug}) {
			this.isDebug = (isDebug === "true");
			this.actions = actions;
			if (this.props.maximizedPeer !== maximizedPeer) {
				this.pushPeerScreen(maximizedPeer);
			}
			if (sessionToken && iceServerStatus == 'started') {
							this.initWebRTC(server, sessionToken);
			}
		}

		handleVideoInterrupted() {
			this.webrtc.getPeers(this.props.maximizedPeer, 'channel', 'companion').forEach((peer) => {
				peer.send("streamInterrupted", {});
			});
			this.props.actions.videoPaused({});
		}

		handleVideoPlaying() {
			this.props.actions.videoPlaying({});
		}

		render(props, {srcObject}) {
			return (
				<div>
					<MainView srcObject={srcObject} onVideoInterrupted={this.handleVideoInterrupted} onVideoPlaying={this.handleVideoPlaying} isDebug={this.isDebug} />
				</div>
			);
		}
	}
);

const App = (props) => (
	<Provider store={store}>
		<AppBase {...props} />
	</Provider>
);

export default App;
export { App, AppBase };
