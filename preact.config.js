/*
  * SPDX-FileCopyrightText: Copyright 2023 LG Electronics Inc.
  * SPDX-License-Identifier: LicenseRef-LGE-Proprietary
  */
/**
 * Function that mutates original webpack config.
 * Supports asynchronous changes when promise is returned.
 *
 * @param {object} config - original webpack config.
 * @param {object} env - options passed to CLI.
 * @param {WebpackConfigHelpers} helpers - object with useful helpers when working with config.
 **/
export default function (config, env, helpers) {
	config.output.publicPath = './';
	let plugin = helpers.getPluginsByName(config, 'SWPrecacheWebpackPlugin')[0];
	if (plugin) {
		let { index } = plugin;
		config.plugins.splice(index, 1);
	}
}
