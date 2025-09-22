/*
  * SPDX-FileCopyrightText: Copyright 2023 LG Electronics Inc.
  * SPDX-License-Identifier: LicenseRef-LGE-Proprietary
  */
import { Component } from 'preact';

export default class VideoView extends Component {
	constructor(props) {
		super();
		this.checkInterrupted = this.checkInterrupted.bind(this);
		this.calculateFPS = this.calculateFPS.bind(this);
		this.shouldComponentUpdate = this.shouldComponentUpdate.bind(this);
		this.playing = false;
		this.lastTime = 0;
		this.lastDecodedTime = 0;
		this.lastDecodedFrameCount = 0;
		this.interruptedInterval = setInterval(this.checkInterrupted, 1000);
		this.FPSInterval = setInterval(this.calculateFPS, 500);
		this.fpsLogs = [];
		this.fpsLength = 6;
	}

	shouldComponentUpdate({srcObject}) {
		if (!this.videoElement) {
			return true;
		}
		if (typeof srcObject == "undefined") {
			return false;
		}
		var videoSrcObject = this.videoElement.srcObject;
		var shouldUpdate = (videoSrcObject && !srcObject) || (!videoSrcObject && srcObject) || (videoSrcObject && srcObject && videoSrcObject.id != srcObject.id);
		if (this.videoElement && shouldUpdate) {
			if (typeof srcObject != "object") {
				this.videoElement.srcObject = null;
				this.videoElement.pause();
			} else {
				this.videoElement.srcObject = srcObject || "";
				this.videoElement.play();
			}
			this.playing = false;
			this.lastTime = 0;
			return false;
		}
		return shouldUpdate;
	}

	componentDidMount() {
		this.videoElement.addEventListener('loadedmetadata', function(e) {
			this.props.updateDebugInfo && this.props.updateDebugInfo({
				width: this.videoElement.videoWidth,
				height: this.videoElement.videoHeight
			});
		}.bind(this));

		this.videoElement.addEventListener('resize', function(e) {
			this.props.updateDebugInfo && this.props.updateDebugInfo({
				width: this.videoElement.videoWidth,
				height: this.videoElement.videoHeight
			});
		}.bind(this));
	}

	checkInterrupted() {
		if (!this.videoElement) {
			this.playing = false;
			return;
		}
		var currentTime = this.videoElement.currentTime;
		if (currentTime <= this.lastTime && currentTime > 0 && this.playing) {
			this.playing = false;
		} else if (currentTime > this.lastTime) {
			if (!this.playing) {
				// We're now playing, indicate to QML
				this.props.onVideoPlaying && this.props.onVideoPlaying();
			}
			this.playing = true;
		}
		this.lastTime = currentTime;
	}

	calculateFPS() {
		let fps = 0;
		if (!this.videoElement) {
			this.lastDecodedTime = 0;
			this.lastDecodedFrameCount = 0;
			this.fps = 0;
			this.fpsLogs = [];
			this.props.updateDebugInfo && this.props.updateDebugInfo({fps});
			return;
		}
		let currentDecodedTime = new Date().getTime();
		let currentDecodedFrameCount = this.videoElement.webkitDecodedFrameCount;
		if (this.lastDecodedTime < currentDecodedTime && this.lastDecodedTime > 0) {
			let deltaTime = this.lastDecodedTime - currentDecodedTime;
			if (currentDecodedFrameCount >= this.lastDecodedFrameCount) {
				let frameCounts = this.lastDecodedFrameCount - currentDecodedFrameCount;
				fps = frameCounts * 1000 / deltaTime;
			} else {
				// first time after changed to new stream
				fps = 0;
			}
			this.fpsLogs.push(fps);
			if (this.fpsLogs.length > this.fpsLength) {
				this.fpsLogs.shift();
			}
			var sum = 0;
			for (var i = 0; i < this.fpsLogs.length; i++) {
				sum += this.fpsLogs[i];
			}
			this.props.updateDebugInfo && this.props.updateDebugInfo({fps: sum / this.fpsLogs.length});
		}
		this.lastDecodedTime = currentDecodedTime;
		this.lastDecodedFrameCount = currentDecodedFrameCount;
	}

	render({srcObject}) {
		return (
			<video srcObject={srcObject || ""} autoplay ref={ c => this.videoElement = c } />
		);
	}
}

