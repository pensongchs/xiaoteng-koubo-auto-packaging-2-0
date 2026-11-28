import React from 'react';
import {Composition, getInputProps, registerRoot} from 'remotion';
import {createEditorialRenderer, EditorialPlan, layoutFor} from '../templates/renderer/EditorialRenderer';

const Root: React.FC = () => {
  const {plan, assetBase, sourceFrameBase} = getInputProps<{plan: EditorialPlan; assetBase: string; sourceFrameBase: string}>();
  const renderer = React.useMemo(() => createEditorialRenderer(plan, assetBase, sourceFrameBase), [plan, assetBase, sourceFrameBase]);
  const common = {durationInFrames: Math.ceil(plan.meta.duration * plan.meta.fps), fps: plan.meta.fps, width: layoutFor(plan.meta.aspect).W, height: layoutFor(plan.meta.aspect).H};
  return <><Composition id="Editorial" component={renderer.Video} {...common}/><Composition id="EditorialSafe" component={renderer.SafeVideo} {...common}/></>;
};
registerRoot(Root);
