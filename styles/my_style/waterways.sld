<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld"
  xmlns:se="http://www.opengis.net/se" xmlns:ogc="http://www.opengis.net/ogc"
  version="1.1.0">
  <NamedLayer><se:Name>waterways</se:Name><UserStyle><se:Name>waterways</se:Name>
    <se:FeatureTypeStyle>

      <se:Rule>
        <ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>fclass</ogc:PropertyName><ogc:Literal>river</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>
        <se:LineSymbolizer><se:Stroke>
          <se:SvgParameter name="stroke">#5090c0</se:SvgParameter>
          <se:SvgParameter name="stroke-width">2</se:SvgParameter>
          <se:SvgParameter name="stroke-linecap">round</se:SvgParameter>
        </se:Stroke></se:LineSymbolizer>
      </se:Rule>

      <se:Rule>
        <ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>fclass</ogc:PropertyName><ogc:Literal>canal</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>
        <se:LineSymbolizer><se:Stroke>
          <se:SvgParameter name="stroke">#4080b0</se:SvgParameter>
          <se:SvgParameter name="stroke-width">1.5</se:SvgParameter>
          <se:SvgParameter name="stroke-linecap">round</se:SvgParameter>
        </se:Stroke></se:LineSymbolizer>
      </se:Rule>

      <se:Rule>
        <ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>fclass</ogc:PropertyName><ogc:Literal>stream</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>
        <se:LineSymbolizer><se:Stroke>
          <se:SvgParameter name="stroke">#70a8d0</se:SvgParameter>
          <se:SvgParameter name="stroke-width">1</se:SvgParameter>
          <se:SvgParameter name="stroke-linecap">round</se:SvgParameter>
        </se:Stroke></se:LineSymbolizer>
      </se:Rule>

      <se:Rule>
        <ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>fclass</ogc:PropertyName><ogc:Literal>drain</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>
        <se:LineSymbolizer><se:Stroke>
          <se:SvgParameter name="stroke">#90b8d0</se:SvgParameter>
          <se:SvgParameter name="stroke-width">0.8</se:SvgParameter>
          <se:SvgParameter name="stroke-dasharray">4 2</se:SvgParameter>
        </se:Stroke></se:LineSymbolizer>
      </se:Rule>

    </se:FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>
