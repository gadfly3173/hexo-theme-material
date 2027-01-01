// The async bundle may arrive after MDL's load listener would have run.
if (typeof componentHandler !== 'undefined' && document.readyState === 'complete') {
  document.documentElement.classList.add('mdl-js');
  componentHandler.upgradeAllRegistered();
}
