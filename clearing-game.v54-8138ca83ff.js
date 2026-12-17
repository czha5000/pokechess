// Isolated trial entry; the standard demo continues to use the bridge map.
{const Base=DeployGame.Game;DeployGame.Game=class extends Base{constructor(options={}){super({growth:true,...options,arena:'clearing'});}};}
