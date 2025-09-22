/*
  * SPDX-FileCopyrightText: Copyright 2023 LG Electronics Inc.
  * SPDX-License-Identifier: LicenseRef-LGE-Proprietary
  */
import queryString from 'query-string';
const queryProps = queryString.parse(location.search);

import './style';

import App from './App/App';

export default () => {
	if (typeof PalmSystem !== "undefined") {
		return (<App port={JSON.parse(PalmSystem.launchParams).port || 0} server={JSON.parse(PalmSystem.launchParams).server || '127.0.0.1'} />);
	}
	return (<App {...queryProps} />);
};
