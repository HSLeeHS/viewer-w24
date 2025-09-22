/*
  * SPDX-FileCopyrightText: Copyright 2023 LG Electronics Inc.
  * SPDX-License-Identifier: LicenseRef-LGE-Proprietary
  */
import { createStore } from 'smitty';

// Create a store with initial state
const initialState = {
	sessionToken: false,
	iceServerStatus: false,
	maximizedPeer: false,
	isDebug: false,
	shouldPlay: false
};
const store = createStore(initialState);

store.createActions({
	setSocket: 'setSocket',
	updateSyncObject: 'updateSyncObject',
	updatePeers: 'updatePeers',
	updateThumbnail: 'updateThumbnail',
	requestMaximize: 'requestMaximize',
	requestMinimize: 'requestMinimize',
	userWindowMinimized: 'userWindowMinimized',
	userWindowClosed: 'userWindowClosed',
	userWindowRestored: 'userWindowRestored',
	videoPaused: 'videoPaused',
	videoPlaying: 'videoPlaying',
	readyToStream: 'readyToStream'
});

// add a reducer
store.handleActions({
	[store.actions.setSocket]: (state, socket, type) => {
		store.socket = socket;
		store.socket.onmessage = (message) => {
			if (message && message.data) {
				if (message.data === "ping") {
					store.socket.send("pong");
					return;
				}
				try {
					let newObject = JSON.parse(message.data);
					store.actions.updateSyncObject(newObject);
					console.log("socket.onmessage: %s", newObject);
				} catch (e) {
					console.warn("State synchronization failed for message: %s", message.data);
				};
			}
		};
		return state;
	},
	[store.actions.updateSyncObject]: (state, data, type) => {
		// Merge the new sync object into the state
		let newState = Object.assign({}, state, data);
		return newState;
	},
	'*': (state, data, type) => {
		// Log the dispatch
		if (type !== store.actions.updateSyncObject && type !== store.actions.setSocket && store.socket && store.socket.readyState === WebSocket.OPEN) {
			store.socket.send(JSON.stringify({
				type,
				data
			}));
		}
		return state;
	}
});

export default store;
