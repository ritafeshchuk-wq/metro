# Station depth and platform position

Station cards carry a separate field for depth. It refers to the published
station or platform depth below the surface, and preserves the measurement
reference in the note when the source differentiates between platform levels.
The field does not treat the bottom of an excavation, train tunnel, shaft,
or elevator travel as a platform depth.

* The city files `station-depth-{moscow,new-york,beijing}.json` key records
  to IDs in the corresponding city map. `source` is a zero-based index
  into the same file's source list.
* An above-ground platform is not a depth of zero. Ground-level, elevated,
  open-cut, and mixed stations have distinct labels.
* When a reliable source describes a station as underground without giving
  a verifiable number, the card says so. When even the position is not
  verified, the card makes that clear too.
* Multiple station objects in a transfer can have different depths. An
  individual value must match the specific platform or line, and is not
  automatically copied across transfers.

Run `python content/build-station-depth.py` after editing a source file, and
`python content/build-station-depth.py --check` to validate the checked-in
browser data. The renderer is covered by `node --test tests/station-depth.test.cjs`.
