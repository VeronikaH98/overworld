<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld"
  xmlns:se="http://www.opengis.net/se" xmlns:ogc="http://www.opengis.net/ogc"
  version="1.1.0">
  <NamedLayer><se:Name>railways</se:Name><UserStyle><se:Name>railways</se:Name>
    <se:FeatureTypeStyle>

      <se:Rule>
        <ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>fclass</ogc:PropertyName><ogc:Literal>rail</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>
        <se:LineSymbolizer><se:Stroke>
          <se:SvgParameter name="stroke">#333333</se:SvgParameter>
          <se:SvgParameter name="stroke-width">2</se:SvgParameter>
          <se:SvgParameter name="stroke-linecap">square</se:SvgParameter>
        </se:Stroke></se:LineSymbolizer>
      </se:Rule>

      <se:Rule>
        <ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>fclass</ogc:PropertyName><ogc:Literal>tram</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>
        <se:LineSymbolizer><se:Stroke>
          <se:SvgParameter name="stroke">#666666</se:SvgParameter>
          <se:SvgParameter name="stroke-width">1.5</se:SvgParameter>
          <se:SvgParameter name="stroke-dasharray">6 3</se:SvgParameter>
        </se:Stroke></se:LineSymbolizer>
      </se:Rule>

      <se:Rule>
        <ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>fclass</ogc:PropertyName><ogc:Literal>subway</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>
        <se:LineSymbolizer><se:Stroke>
          <se:SvgParameter name="stroke">#333333</se:SvgParameter>
          <se:SvgParameter name="stroke-width">2</se:SvgParameter>
          <se:SvgParameter name="stroke-linecap">square</se:SvgParameter>
        </se:Stroke></se:LineSymbolizer>
      </se:Rule>
    </se:FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>
