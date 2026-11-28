import updateManager from './common/updateManager';
import { handleError } from './utils/errorHandler';
import { initializeDemoData } from './services/demo/index';

App({
  onLaunch: function () {
    initializeDemoData();
  },
  onShow: function () {
    updateManager();
  },
  onError(error) {
    handleError(error);
  },
  onUnhandledRejection(res) {
    handleError(res?.reason || res);
  },
});
