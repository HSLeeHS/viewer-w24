/*
  * SPDX-FileCopyrightText: Copyright 2023 LG Electronics Inc.
  * SPDX-License-Identifier: LicenseRef-LGE-Proprietary
  */
import { Component } from 'preact';
import VideoView from './VideoView';

export default class MainView extends Component {
	constructor(props) {
		super();
		this.debugDisplay = this.debugDisplay.bind(this);
		this.updateDebugInfo = this.updateDebugInfo.bind(this);
		this.state = {
			width: 0,
			height: 0,
			fps: 0,
			srcObject: undefined
		}
	}

	updateDebugInfo(info) {
		this.setState({
			...this.state,
			...info
		});
	}

	componentWillReceiveProps({srcObject}) {
		if (typeof srcObject == "undefined") {
			return;
		}
		this.setState({
			...this.state,
			srcObject
		});
	}

	debugDisplay() {
		if (this.props.isDebug) {
			return(
				<div id="debug_display">
					<p>Resolution: {this.state.width} x {this.state.height}</p>
					<p>FPS: {this.state.fps.toFixed(2)}</p>
				</div>
			);
		} else {
			return null;
		}
	}

	render({onVideoPlaying}, {srcObject}) {
		return (
			<div>
				{this.debugDisplay()}
				<VideoView srcObject={srcObject} updateDebugInfo={this.updateDebugInfo} onVideoPlaying={onVideoPlaying} />
			</div>
		);
	}
}
