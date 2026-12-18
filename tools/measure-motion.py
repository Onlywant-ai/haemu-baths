"""Optional offline diagnostic for a rendered walk. Requires OpenCV and NumPy.

Usage: python tools/measure-motion.py preview/haemu-32s.mp4
Compare recordings with the same frame rate. This estimates apparent image
motion, including parallax and editorial changes. It cannot recover the rig.
"""
import argparse
from pathlib import Path
import cv2 as cv
import numpy as np


def track(previous, current, mask):
    points = cv.goodFeaturesToTrack(previous, 400, .006, 16, mask=mask, blockSize=5)
    if points is None or len(points) <= 16:
        return None
    mapped, status, error = cv.calcOpticalFlowPyrLK(
        previous, current, points, None, winSize=(21, 21), maxLevel=3)
    valid = ((status == 1) & (error < 15)).ravel()
    if valid.sum() <= 10:
        return None
    src = points[valid].reshape(-1, 2) - [480, 270]
    dest = mapped[valid].reshape(-1, 2) - [480, 270]
    model, keep = cv.estimateAffinePartial2D(src, dest, ransacReprojThreshold=3.3)
    if model is None or keep.sum() / len(points) <= .35:
        return None
    angle = np.degrees(np.arctan2(model[1, 0], model[0, 0]))
    return model[0, 2], model[1, 2], angle


def report(path):
    source = cv.VideoCapture(str(path))
    if not source.isOpened():
        raise ValueError(f'Cannot open {path}')
    width = source.get(cv.CAP_PROP_FRAME_WIDTH)
    height = source.get(cv.CAP_PROP_FRAME_HEIGHT)
    fps = source.get(cv.CAP_PROP_FPS)
    if abs(width / height - 16 / 9) > .01:
        source.release()
        raise ValueError('Use a 16:9 capture. Do not use the stacked comparison video.')
    mask = np.zeros((540, 960), dtype=np.uint8)
    mask[24:-24, 35:-35] = 255
    previous = None
    pairs, motion = 0, []
    try:
        while True:
            ok, image = source.read()
            if not ok:
                break
            reduced = cv.resize(image, (960, 540), interpolation=cv.INTER_AREA)
            current = cv.cvtColor(reduced, cv.COLOR_BGR2GRAY)
            if previous is not None:
                pairs += 1
                sample = track(previous, current, mask)
                if sample is not None:
                    motion.append(sample)
            previous = current
    finally:
        source.release()
    if not motion:
        raise ValueError(f'No reliable correspondences in {path}')
    values = np.abs(motion) * [width / 960, height / 540, 1]
    print(f'{path} ({width:g} x {height:g} at {fps:g} fps) | {len(motion)}/{pairs} pairs')
    for quantile in [50, 90]:
        x, y, angle = np.percentile(values, quantile, axis=0)
        print(f'P{quantile} | x {x:.3f} px | y {y:.3f} px | rotation {angle:.3f} deg per frame')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('videos', nargs='+', type=Path)
    cv.setNumThreads(3)
    for movie in parser.parse_args().videos:
        report(movie)
