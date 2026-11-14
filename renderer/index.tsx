import React from 'react';
import {Composition, getInputProps, registerRoot} from 'remotion';
import {createEditorialRenderer, EditorialPlan} from '../templates/renderer/EditorialRenderer';

const Root: React.FC = () => {
  const {plan, sourceUrl, assetBase} = getInputProps<{plan: EditorialPlan; sourceUrl: string; assetBase: string}>();
  const renderer = React.useMemo(() => createEditorialRenderer(plan, sourceUrl, assetBase), [plan, sourceUrl, assetBase]);
  const common = {durationInFrames: Math.ceil(plan.meta.duration * plan.meta.fps), fps: plan.meta.fps, width: 1080, height: 1920};
  return <><Composition id="Editorial" component={renderer.Video} {...common}/><Composition id="EditorialSafe" component={renderer.SafeVideo} {...common}/></>;
};
registerRoot(Root);
